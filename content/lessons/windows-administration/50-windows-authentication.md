# Module 50: Windows Authentication

Earlier modules created users, groups and permissions. This module looks at what happens before a permission check: **authentication**, the step where Windows proves who is asking. Most "access denied" and "the password is wrong but I know it is right" tickets come from this step. You will learn the two protocols Windows uses inside a domain (Kerberos and NTLM), how LDAP fits in, how to follow a logon from start to finish, and how to read the evidence when it fails.

## Lesson 1: Kerberos

Imagine a company where every file server, print server and database had to check each employee's password itself. Every server would need a copy of every password, or would have to ask a central system each time, and the password would travel across the network again and again. **Kerberos** solves this the way a conference does with badges: you prove who you are once at the front desk, you get a badge, and every room accepts the badge without asking for your passport again. Kerberos is the default authentication protocol in an Active Directory domain, so almost every sign-in you make at work depends on it. By the end of this lesson you should be able to describe the three exchanges Kerberos uses, say what a ticket is and where it comes from, and name the things that make Kerberos fail.

### Who is involved

Kerberos has three parties. The **client** is the computer acting for the user. The **service** is whatever the user wants to reach, such as a file share on the server HQ-FS01. The third party is the **Key Distribution Center (KDC)**, a service that both the client and the service trust. In a Windows domain the KDC runs on every domain controller and uses the Active Directory database to look up accounts and their secret keys. A key here is a secret value derived from an account's password, known only to the account and to the domain controllers.

The central idea is that the KDC hands out **tickets**. A ticket is a small block of data that says "this user is who they claim to be", and it is encrypted so that only the intended receiver can read it. The client carries tickets around but cannot read or change the ones meant for a service, and a service never needs the user's password, because it trusts what the KDC wrote.

### The three exchanges

Follow the diagram while you read, using a user called Priya Shah who signs in to a laptop and then opens `\\HQ-FS01.corp.example.com\Finance`. Each arrow in the diagram is one of the exchanges below.

{{visual:kerberos-tickets}}

The first exchange happens when Priya types her password at sign-in. The laptop sends an **authentication request** to the KDC. This is called the **AS exchange**, for authentication service. In a domain, the request also contains proof that the sender knows the password, built by encrypting the current time with a key derived from it, so the password itself is never sent. If the proof checks out, the KDC replies with a **Ticket Granting Ticket (TGT)**. The TGT is Priya's badge for the day: it proves she signed in, and it lets her ask for tickets to other things. By default a TGT is valid for 10 hours and can be renewed for up to 7 days, and the laptop keeps it in memory.

The second exchange happens when Priya opens the share. The laptop shows its TGT to the KDC and asks for a ticket for the file server. This is the **TGS exchange**, for ticket granting service. The KDC answers with a **service ticket**, which is valid only for that one service and which only that service can decrypt.

The third exchange is the **AP exchange**, for application. The laptop hands the service ticket to the file server. The server decrypts it with its own key, which is something only the real file server and the KDC share, and finds Priya's name and group memberships inside. The server now knows who she is without ever contacting a domain controller and without seeing her password. The laptop keeps the service ticket in its cache, so the next connection to the same server skips the second exchange.

### How the KDC knows which service you mean

When the laptop asks for a ticket, it must name the service. Kerberos does this with a **service principal name (SPN)**, which looks like `cifs/HQ-FS01.corp.example.com`: the kind of service (`cifs` is file sharing), then the server name. An SPN is stored on the account that runs the service. For a service on a domain-joined server, that account is normally the server's computer account, and Windows registers the common SPNs for it automatically. When the KDC receives a request for `cifs/HQ-FS01.corp.example.com`, it looks up which single account holds that name and encrypts the ticket with that account's key.

This explains two behaviours that surprise beginners. First, Kerberos works with names. If Priya types `\\192.168.10.20\Finance` instead of the server name, the laptop has no SPN to ask for, so it usually cannot use Kerberos and falls back to the older NTLM protocol you meet in the next lesson. Second, each SPN must belong to exactly one account. If two accounts hold the same SPN, the KDC cannot tell which key to use, and the service fails.

### What Kerberos needs in order to work

Kerberos has three dependencies, and most failures trace back to one of them. The first is **time**. The proof the client sends contains a timestamp, and tickets have start and end times, so the clocks of the client and the domain controller must agree. By default the allowed difference, called **clock skew**, is 5 minutes. A virtual machine restored from a snapshot with a wrong clock is a classic cause.

The second dependency is **DNS**. The client finds a domain controller by asking DNS, and it turns the server name into an address the same way. If DNS is wrong, Kerberos never starts. The third is the **network path**: the client must reach a domain controller on port 88, over TCP and UDP, which is the Kerberos port. A firewall that blocks it breaks sign-in for a whole site.

A last practical point: tickets are cached, so a change you make is not always visible straight away. If you fix an SPN or a group membership, the client may still hold the old ticket until it expires or you clear it, which is why testing a fix starts with `klist purge`.

### In practice

Priya reports that the Finance share asks her for a password even though she is signed in. Start from her laptop. List the tickets in the session and clear them to force fresh ones:

```powershell
klist
klist purge
```

`klist` prints each cached ticket with its server name, such as `cifs/HQ-FS01.corp.example.com`, and its start and end times. A TGT shows as a ticket for `krbtgt/CORP.EXAMPLE.COM`. If no `cifs/` ticket appears after she opens the share, Kerberos was not used for that connection.

See which SPNs a computer account holds, and look for duplicates (`-X` searches for duplicates, and `-F` widens the search from the current domain to the whole forest):

```powershell
setspn -L HQ-FS01
setspn -F -X
```

Find the domain controller the laptop is using:

```powershell
nltest /dsgetdc:corp.example.com
```

On the domain controller, Kerberos requests appear in the Security log: event **4768** is a TGT request and **4769** is a service ticket request.

### Common mistakes

- Ignoring clock problems. A virtual machine with a wrong clock breaks logons.
- Connecting to `\\192.168.10.20\share` and then wondering why Kerberos was not used.
- Registering the same SPN on two accounts. The KDC cannot choose, and the service fails.
- Testing a fix without running `klist purge`, so the old ticket hides the result.

### Key ideas

- Kerberos has a client, a service and a trusted KDC that runs on every domain controller. The service never sees the user's password.
- Three exchanges: AS (get a TGT at sign-in), TGS (trade the TGT for a service ticket) and AP (give the service ticket to the service).
- A TGT lasts 10 hours by default and can be renewed for up to 7 days.
- The KDC finds the right account for a service through its SPN, so Kerberos needs a name that matches a registered SPN.
- Kerberos depends on clocks within 5 minutes, working DNS and a path to a domain controller on port 88.

### Key terms

- **KDC**: the domain controller service that issues tickets.
- **TGT**: the ticket that proves you signed in and lets you ask for service tickets.
- **Service ticket**: a ticket for one specific service.
- **SPN**: the name that identifies a service to the KDC.
- **Clock skew**: the difference between two computers' clocks.

## Lesson 2: NTLM

Kerberos needs a name, a domain controller and good clocks. Plenty of real situations offer none of those: a laptop that is not joined to the domain, an old scanner that sends files to a share, a script that connects by IP address. For those cases Windows keeps an older protocol, **NTLM**, which works with much less. This lesson explains how NTLM proves identity, why it is the weaker choice, how to tell which protocol a logon used, and how to reduce its use safely. After it you should be able to look at a logon and say whether it used Kerberos or NTLM, and give the reason Windows fell back.

### The challenge and the response

NTLM is a **challenge-response** protocol. The idea is to prove you know a secret without sending the secret. Suppose Priya connects to the file server HQ-FS01 and NTLM is used. The server does not ask for her password. It sends back a random number, the **challenge**. Priya's computer combines the challenge with a **hash** of her password (a fixed-length scrambled value that is easy to compute from the password and impractical to reverse) and sends the result back as the **response**. Because the challenge is different each time, an old response is useless for a new attempt.

The server cannot check the response by itself, since it does not have Priya's hash. It passes the challenge and response to a domain controller, which holds the hash and works out the expected answer. This call travels through the **Netlogon secure channel**, the protected link every domain member keeps with a domain controller. The domain controller says yes or no, and the server lets Priya in or refuses. If the account is a local account on the server rather than a domain account, the server checks its own account database instead.

### Why Windows still uses it

NTLM is not a leftover to ignore: Microsoft's documentation says it must be used between systems in a workgroup, and it is also used for local logons on computers that are not domain controllers. Inside a domain, Windows tries Kerberos first and uses NTLM when Kerberos cannot work. The usual reasons are that the client connected by IP address, that the service has no SPN registered, that the client is not joined to the domain, or that no domain controller could be reached. Some applications also ask for NTLM directly.

Knowing the reasons turns an annoying fallback into a clue. If a share that should use Kerberos is using NTLM, one of those four things is true, and checking them in order usually finds it.

### Why NTLM is the weaker protocol

NTLM has three weaknesses worth understanding. First, the hash is as good as the password inside the protocol, because the response is built from the hash. An attacker who steals a hash from memory or a disk can answer challenges without ever learning the password. This is called **pass-the-hash**. Second, NTLM gives no **mutual authentication**: the server learns who the client is, but the client cannot confirm the server is real, which Kerberos does allow. Third, the server must call a domain controller for every connection, instead of reading a ticket, which adds load and failure points. If that domain controller is slow or unreachable, every NTLM logon to the server slows or fails with it.

NTLM also comes in versions. **NTLMv2** is the current one. The older LM and NTLMv1 responses are much easier to break and should be disabled where nothing needs them.

### Reducing NTLM without breaking things

Microsoft recommends moving away from NTLM, but switching it off blindly breaks printers, scanners and old applications that nobody remembered. The safe order is **audit first, then restrict**. Windows has policies under **Security Options** that log NTLM use without blocking it, such as **Network security: Restrict NTLM: Audit NTLM authentication in this domain**. After a few weeks you read the log, fix each user of NTLM (often by giving the service a proper name and SPN, or by connecting by name instead of IP address), and only then turn on blocking, adding exceptions for the few systems that cannot change yet.

A related problem is not about policy at all: if a member computer's machine password falls out of step with Active Directory, its secure channel breaks and logons that need a domain controller fail, even though the user did nothing wrong.

### In practice

Find out which protocol a logon used. In the Security log on the server, event **4624** (successful logon) has an **Authentication Package** field that reads `Kerberos` or `NTLM`. Event **4776** is logged on the domain controller when it validates an NTLM credential.

Check a computer's secure channel to the domain. `Test-ComputerSecureChannel` returns `True` when the channel works. It is meant for domain member computers, not domain controllers, where it can report false errors. `nltest /sc_verify` asks the domain directly:

```powershell
Test-ComputerSecureChannel -Verbose
nltest /sc_verify:corp.example.com
```

To find who still uses NTLM, turn on the audit settings under **Security Options**, then read the **NTLM** log under **Applications and Services Logs > Microsoft > Windows**.

### Common mistakes

- Blocking NTLM across the domain without auditing first. Printers, scanners and old applications stop working.
- Leaving LM and NTLMv1 enabled "for compatibility".
- Fixing the symptom with an IP address in a script, which forces NTLM.
- Assuming a user is "using Kerberos" without looking at the log.

### Key ideas

- NTLM proves knowledge of a password hash with a challenge and a response, so the password is not sent.
- A resource server asks a domain controller (through the secure channel) to check the response.
- Windows uses NTLM when Kerberos cannot work: IP address, no SPN, no domain join or no domain controller.
- NTLM allows pass-the-hash, lacks mutual authentication and costs a domain controller call per connection.
- Audit NTLM use before restricting it.

### Key terms

- **NTLM**: the challenge-response protocol used when Kerberos cannot be.
- **Challenge-response**: proving knowledge of a secret without sending it.
- **Secure channel**: the trusted link between a member computer and a domain controller.
- **Pass-the-hash**: reusing a stolen password hash to authenticate.

## Lesson 3: LDAP

Kerberos and NTLM answer one question: who are you? Applications often need a different one: which groups is this person in, what is their email address, and is the account still enabled? Active Directory stores all of that, and **LDAP (Lightweight Directory Access Protocol)** is the standard way to ask. A web portal, a VPN appliance, a Linux server or a wiki that says "sign in with your company account" is usually talking LDAP to a domain controller. This lesson explains what LDAP does, how a connection starts, how to protect it, and why old applications break when Windows tightens the rules. You should finish able to configure an application's directory settings sensibly and diagnose one that cannot connect.

### What LDAP is for

A directory is a database organised as a tree of objects, and LDAP is the language for searching and changing it. Every object has a **distinguished name (DN)** that describes its place in the tree, such as `CN=Priya Shah,OU=Finance,DC=corp,DC=example,DC=com`. An application sends a **search**: a starting point in the tree and a filter, for example "users whose account name is `pshah`". The domain controller answers with the matching objects and the attributes requested, such as `memberOf`, which lists group memberships.

So LDAP is both a lookup service and a way to check a password. An application that wants to sign Priya in can search for her object, then try to **bind** as her, and treat success as proof that her password is right. The same application can then read her groups to decide what she may do inside the application.

### Ports and the global catalog

A domain controller listens for LDAP on port **389** and for LDAP wrapped in TLS, called **LDAPS**, on port **636**. TLS is the encryption used by secure websites. The **global catalog** is a second service that holds a partial copy of every object in the whole forest, which is useful for searching across domains. It listens on **3268**, and on **3269** with TLS. An application that must find a user without knowing which domain holds them should use the global catalog.

### Binding: proving who is asking

Before a client can search, it **binds**, which means it authenticates to the directory. There are three kinds. An **anonymous bind** sends no credentials, and Active Directory normally refuses to return useful data for it. A **simple bind** sends a distinguished name and a password. A **SASL bind** uses a mechanism such as Kerberos or NTLM through the Windows negotiation, so the password is never sent.

The danger sits in the middle one. A simple bind sends the password as plain text, so on port 389 without encryption anyone on the network path can read it. The fix is to encrypt the connection, either by using LDAPS on port 636 or by starting on 389 and upgrading with **StartTLS**. Many appliances default to the unencrypted choice, so checking this setting is one of the most useful things you can do when onboarding an application.

### Signing and channel binding

Encryption hides data. A second set of protections stops an attacker from changing messages or relaying them to another server. **LDAP signing** adds a check that LDAP messages were not altered in transit. **Channel binding** ties the authentication to the TLS connection it happened on, so it cannot be replayed on a different one. Microsoft has been moving Windows towards requiring both. The practical result is that an old application doing an unsigned simple bind can start failing after a domain controller update or a policy change, with an error such as "strong authentication required". The domain controller helps you find these applications before you turn enforcement on: its Directory Service log records event 2887 once a day when it has accepted unsigned binds, and with extra LDAP diagnostic logging switched on it records event 2889 for each client that made one, naming the address.

### Which account should the application use

An application that searches the directory needs its own account to bind with, called a **service account**. Give it only the read rights it needs and never a domain admin account, so a leaked password exposes little. Prefer an account that does not depend on a person: if Priya's personal account is used for the binding and she changes her password, every sign-in on the application stops. Point the application at the domain name (`corp.example.com`) rather than one domain controller, so it keeps working while a domain controller is rebooted.

Last, check what format of user name the application expects when it binds as a user: `pshah@corp.example.com` (user principal name), `CORP\pshah`, or the full distinguished name. Using the wrong one is the commonest cause of "invalid credentials" when the password is correct.

### In practice

Check that a domain controller answers on the LDAP ports:

```powershell
Test-NetConnection HQ-DC01 -Port 389
Test-NetConnection HQ-DC01 -Port 636
```

`TcpTestSucceeded : True` means the port is reachable. If 636 fails while 389 works, no certificate is installed for LDAPS on that domain controller.

Run the kind of search an application would run, using the Active Directory module:

```powershell
Get-ADUser -Filter "SamAccountName -eq 'svc-backup'" -Server HQ-DC01 -Properties MemberOf
```

Use `ldp.exe`, included with the AD tools, to connect, bind and search by hand when an application's settings do not work. If `ldp.exe` can bind and the application cannot, the problem is in the application's settings, not the directory.

### Common mistakes

- Configuring an application to use port 389 with a simple bind and no encryption.
- Using a personal or admin account for the application's bind, which then breaks when the password changes.
- Pointing an application at a single domain controller name instead of the domain name, so it fails during maintenance.
- Mixing up the user name format (`user@corp.example.com`, `CORP\user` or a full distinguished name) that an application expects.

### Key ideas

- LDAP lets applications search and change the directory, and bind to check credentials.
- Ports: 389 (LDAP), 636 (LDAPS), 3268 and 3269 (global catalog).
- A simple bind sends the password in clear text unless the connection is encrypted with LDAPS or StartTLS.
- LDAP signing and channel binding protect messages from tampering and relay, and unsigned old applications can break when they are required.
- Use a dedicated service account with read-only rights and the domain name, not one domain controller.

### Key terms

- **LDAP**: the protocol for querying and changing the directory.
- **Bind**: authenticating to the directory.
- **LDAPS**: LDAP protected with TLS.
- **Global catalog**: a partial, forest-wide copy of directory data used for searches.
- **LDAP signing**: a check that LDAP messages were not changed in transit.

## Lesson 4: Authentication flows step by step

You now have the parts: Kerberos tickets, NTLM challenges, DNS, domain controllers and logs. A real sign-in uses them in a fixed order, and knowing the order is what lets you say which part failed instead of guessing. This lesson walks three everyday logons from the first keystroke to the log entry they leave, then turns the walk into a troubleshooting routine. By the end you should be able to take a ticket that says "I cannot open the Finance share" and know where to look first, second and third.

### A user signs in at a domain computer

Priya sits down at a laptop joined to `corp.example.com` and types her password. The first thing the laptop must do is find a domain controller, because without one nothing else can happen. It asks DNS for the records that list domain controllers, and DNS answers with names and addresses such as HQ-DC01. The laptop then runs the AS exchange from lesson 1: it sends a request to the KDC on HQ-DC01 that proves she knows her password, and it receives a TGT. Windows builds her desktop and her access token from what the ticket and the directory tell it about her groups.

The logon is recorded as a type 2 logon, called **interactive**, in event 4624 on the laptop. If she had connected with Remote Desktop instead, it would be type 10, **RemoteInteractive**. On the domain controller, the TGT request is event 4768. If her password is wrong, the failure is instead event 4771 on the domain controller (or 4625 on the laptop for a local failure).

### A user opens a file share

Priya double-clicks `\\HQ-FS01.corp.example.com\Finance`. She already has a TGT, so the laptop first checks DNS for the address of the server, then asks the KDC for a service ticket for `cifs/HQ-FS01.corp.example.com`. That is the TGS exchange, logged on the domain controller as event 4769. The laptop presents the ticket to the server in the AP exchange. The file server reads the ticket, builds a token for her, and records a **network logon**, type 3, in its own Security log as event 4624 with her name and the **Authentication Package** `Kerberos`. Only then does the permission check start, comparing her token with the share and file permissions you set up in earlier modules.

Authentication and authorization are separate steps, and the order matters when you troubleshoot. A "logon failure" message means the first step failed. An "access is denied" message means authentication worked and the permission check said no.

### When the flow falls back

Suppose someone maps the same share using `\\192.168.10.20\Finance`. There is no name, so no SPN can be requested, and the laptop uses NTLM instead. The server asks a domain controller to validate the response through its secure channel, and the domain controller logs event 4776. The same event 4624 on the server now reads `NTLM` for Authentication Package. So the same user, the same share and the same password produce different logs depending on how they connected, and the log tells you which path was taken.

Two further logon types matter for administrators. A Windows service that starts at boot is type 5 (**service**), and a scheduled task running unattended is type 4 (**batch**). The account must hold the right **Log on as a service** or **Log on as a batch job**, otherwise the logon fails even with a correct password.

### Working through a failure in order

Because every flow starts on the client and moves outward, troubleshoot in the same direction: the client, then DNS, then the domain controller, then the server. Starting at the server is the usual mistake, because the failure may have happened before the client ever reached it. At each step ask a single question. Did the client get a ticket? Did DNS return the right name and address? Did the domain controller log the request, and what code did it give? Did the server log the logon, and which package did it use? The next lesson gives you the codes that answer the last two questions.

A worked example shows the value of the order. Priya says the Finance share "does not work" but every other share does. The client holds a TGT, so sign-in is fine, and DNS resolves the server. Event 4769 on the domain controller shows failure code `0x7` for `cifs/HQ-FS01.corp.example.com` (the domain controller logs unknown-SPN failures only when its `KdcExtraLogLevel` registry value includes the flag `0x01`), so the problem is neither her password nor the server's permissions: the name of the service is not registered, perhaps because the server was rebuilt. Following the order located the fault in minutes, and nobody touched her account.

### In practice

Follow one connection to `\\HQ-FS01.corp.example.com\Finance`:

1. On the client, run `klist purge`, then open the share.
2. Run `klist` and look for a `cifs/HQ-FS01.corp.example.com` ticket. If it is there, Kerberos worked.
3. If it is missing, check DNS with `Resolve-DnsName HQ-FS01.corp.example.com` and the SPN with `setspn -L HQ-FS01`.
4. On the file server, read the Security log for event 4624 and its **Authentication Package**.
5. On the domain controller, read 4768 and 4769 for the time of the attempt, or 4776 for NTLM.

### Common mistakes

- Starting on the server when the failure happened before the client ever reached it.
- Reading an old log entry because the time of the test was not noted.
- Forgetting that a cached ticket can hide a change you just made.
- Treating "access is denied" as an authentication problem when it is a permission problem.

### Key ideas

- A domain sign-in: find a domain controller through DNS, run the AS exchange, receive a TGT.
- Opening a share: TGS exchange for a `cifs/` ticket, AP exchange with the server, then a type 3 network logon in event 4624.
- With an IP address or no SPN, the same connection falls back to NTLM and logs 4776 on the domain controller.
- Authentication comes before authorization, and the error message shows which one failed.
- Troubleshoot in the order of the flow: client, DNS, domain controller, server.

### Key terms

- **Logon type**: the way a user logged on, such as interactive (2), network (3), batch (4) or service (5).
- **Authentication package**: the protocol used for a logon, such as Kerberos or NTLM.
- **Network logon**: a logon to a resource over the network (type 3).

## Lesson 5: Common authentication failures

When sign-in fails, the system almost always tells you why, but in a code rather than a sentence. Most failures come from a short list of causes, and once you can read the codes you stop guessing and stop resetting passwords that were never wrong. This lesson takes the causes one at a time, shows which log and which code reveals each one, and ends with a way to search the logs. You should be able to look at an event and name the likely cause and the fix.

### Where the evidence is

Failures are recorded in two places, and they use different numbers. On a domain controller, a failed Kerberos request is event **4771** (a pre-authentication failure) with a Kerberos **failure code** such as `0x18`. On the computer or server where the logon was attempted, a failed logon is event **4625**, with a **Status** and a **Sub Status** in hexadecimal, such as `0xC000006A`. Look in both, and look on the right domain controller, because a domain has several and the request may have gone to any of them. The event shows the client's address, which tells you which computer sent the failing request, and the time, which lets you line it up with what the user was doing. Treat the code as the answer to "why" and the address and time as the answer to "who and when".

### Wrong password and account problems

The most common failure is still the wrong password. On the domain controller it appears as event 4771 with failure code `0x18`, meaning the pre-authentication information was invalid. On the server it appears as event 4625 with sub status `0xC000006A`, a bad password for a valid user name (`0xC0000064` is a user name that does not exist). Before you reset anything, ask where the wrong password is stored. Often a service, a mapped drive or a scheduled task still holds an old saved password, and it keeps failing every few minutes, which can lock the account.

The account itself may be the problem. In event 4625, the code `0xC0000234` means the account is locked out and `0xC0000072` means it is disabled. Either can appear in the **Status** or the **Sub Status** field, so read both. A password that has passed its maximum age appears in event 4771 as `0x17`, the key-expired error. You check these in Active Directory rather than in the log.

### Clock skew

If the clock of the client and the domain controller differ by more than 5 minutes, Kerberos refuses the request with `KRB_AP_ERR_SKEW`, code `0x25`. The user sees a logon failure although the password is right. The fix is to correct time, not the account: domain members take their time from the domain hierarchy, with the domain controller that holds the PDC emulator role at the top, so repair the time source rather than the single computer's clock where you can.

### Service names

Two failures involve SPNs. A request for a service name the directory does not know produces a Kerberos error with failure code `0x7` (`KDC_ERR_S_PRINCIPAL_UNKNOWN`), which the domain controller records in event 4769 when it is set to audit unknown SPNs: the SPN is not registered, perhaps because the service was moved or the user typed an alias that the directory has no record of. The fix is to register the missing name on the right account, or to connect using the real server name. The opposite problem is a **duplicate SPN**, the same name registered on two accounts. The KDC encrypts the ticket with the wrong account's key, so the service cannot read it and returns `KRB_AP_ERR_MODIFIED` (`0x29`). The domain controller may also log `KDC_ERR_PRINCIPAL_NOT_UNIQUE` (`0x8`), which Microsoft's event reference says helps you find duplicate SPNs quickly. `setspn -X` finds these.

### Broken secure channel and DNS

Every domain member has a **machine account password** that it changes automatically and uses to keep its secure channel to a domain controller. If the password stored on the computer and the one in Active Directory differ, for example after the computer was restored from an old backup, the computer can no longer authenticate users and shows messages like "The trust relationship between this workstation and the primary domain failed". Repair it without rejoining the domain, using `Test-ComputerSecureChannel -Repair` with an administrator's credentials.

Last, DNS. When one user fails, the cause is almost always that user's account or password. When a whole floor, site or group of computers fails at once, suspect something shared, such as time, DNS or a domain controller. That one habit of asking how many people are affected saves a lot of time. If the client cannot find a domain controller, no ticket is requested at all, so there is nothing in the domain controller's log to read. Check the client's DNS server settings before anything else when many users at one site fail together.

### In practice

Search the Security log on a domain controller for failures of one account. The filter selects only events 4771 and 4625 from the last 12 hours, then keeps the lines that mention the account:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4771,4625; StartTime=(Get-Date).AddHours(-12)} |
  Where-Object { $_.Message -match 'svc-backup' } |
  Select-Object TimeCreated, Id, Message -First 5
```

Then check the account itself:

```powershell
Get-ADUser svc-backup -Properties LockedOut, Enabled, PasswordExpired, PasswordLastSet
```

For an overnight job that fails, compare the failure time with the password change time and with the job's saved credentials. If `PasswordLastSet` is just before the first failure, the job is still using the old password.

### Common mistakes

- Resetting the password before reading the event, so the evidence is gone.
- Treating every failure as a wrong password.
- Running the search on one domain controller only, when the logon went to another.
- Fixing the SPN on the wrong account, creating a new duplicate.

### Key ideas

- Failures are logged as 4771 (with a Kerberos code) on the domain controller and 4625 (with a Status and Sub Status) on the server.
- `0x18` or `0xC000006A` is a wrong password, `0xC0000234` is a locked account, `0xC0000072` is a disabled account and `0x17` is an expired password.
- `0x25` is clock skew, `0x7` is an unknown SPN and a duplicate SPN breaks tickets.
- A broken secure channel or bad DNS stops authentication before any password is checked.
- Read the evidence before changing anything.

### Key terms

- **Failure code**: the reason the KDC or server gives for a rejection.
- **Sub status**: a more specific reason in event 4625.
- **Duplicate SPN**: the same service name registered on two accounts.
- **Machine account password**: the secret a computer uses to prove itself to the domain.

## Lesson 6: Kerberos delegation and service principal names

Lesson 1 showed a client getting a service ticket for a service principal name. Real applications often have two steps in a row. Priya opens the intranet in her browser. The web server must read her records from a database on another server, and it should see only the records Priya is allowed to see. The web server therefore needs to act as Priya when it talks to the database. That is **delegation**, and the situation where a user's identity must pass from a client to one server and on to a second is called the **double hop**. Without delegation the second hop fails, or runs as the web server's own identity and shows the wrong data. This lesson explains how SPNs are registered correctly, the three kinds of delegation, and why one of them is dangerous. After it you should be able to register an SPN on the right account and choose a safe delegation setting.

### Registering SPNs correctly

An SPN has the form `service/host`, or `service/host:port`, for example `HTTP/intranet.contoso.com` or `MSSQLSvc/sql01.contoso.com:1433`. It ties a service name to the one account that runs the service. When a client asks for a ticket for that SPN, the domain controller finds the account that holds it and encrypts the ticket with that account's key. Only the real service has that key, so only the real service can read the ticket.

Computer accounts get their host SPNs registered automatically. A service that runs under a user account, or under a **group managed service account (gMSA)**, which is an account whose password Windows manages for you, needs its SPN registered by an administrator, or by the service itself if the account is allowed to do so. The rule is one SPN, one account. Registering it on the wrong account, such as the administrator who set the service up, makes the ticket unreadable for the real service. Registering it twice creates a duplicate and breaks the service for everyone.

Names are another trap. The client asks for the SPN that matches the name the user typed. If users reach `sql01` through a DNS alias, the client may ask for a ticket for the alias or for the real server name depending on the application, so check event 4769 on the domain controller to see which service name was actually requested, and register what appears there.

### Three kinds of delegation

**Unconstrained delegation** is the oldest. When a user connects to a server that has it, the server receives a copy of the user's TGT and can use it to act as that user against any service. That is dangerous. Anyone who controls that server, through a stolen password or a flaw in its software, can impersonate every user who connects, including administrators. Domain controllers have it by design, and nothing else should.

**Constrained delegation** limits the damage. On the front-end service's account you list exactly which back-end SPNs it may delegate to, for example the database SPN only. The front end can no longer act as the user toward anything else. The weakness is administrative: the list is kept on the front end's account, so the back end's owner cannot see or control who is allowed to delegate to it, and changing it needed domain administrator rights.

**Resource-based constrained delegation (RBCD)** reverses the control. The back-end service says which front-end accounts may delegate to it, and the setting lives on the back-end account. Its owner controls it without needing domain administrator rights, and it also works when the front end and back end are in different domains. Where you have a choice, RBCD is the usual modern answer to a double hop.

### Accounts that must not be delegated

Some accounts should never have their identity passed along. An account marked **"Account is sensitive and cannot be delegated"**, and every member of the **Protected Users** group, is refused delegation by the KDC. Members of Protected Users are also refused NTLM, and their TGTs last only 240 minutes with no renewal beyond that, so test sign-in before adding anyone to the group. Use this for administrator accounts. When delegation does not work for one account but works for others, check for this setting before looking elsewhere. It is the intended behaviour, not a fault. If a front end really must act for such a user, the answer is a different design rather than weakening the protection, because the whole point of the setting is that a compromised server cannot misuse that identity.

### Testing without the old ticket in the way

Clients cache tickets. If you change an SPN or a delegation setting and test immediately, the client may still hold an old ticket that was built before your change, and the test shows the old result. Run `klist purge` on the test client first, and on the front-end server too when the second hop is the one being tested, because it caches its own tickets. Tickets also carry the group memberships the user had when they were issued, so after adding a user to a group they may need to sign out and in again before delegation and permissions reflect it.

### In practice

List the SPNs on an account and look for duplicates in the forest:

```cmd
setspn -L svc-web
setspn -X
```

Register an SPN on the service account, the account that actually runs the service:

```cmd
setspn -S HTTP/intranet.contoso.com CONTOSO\svc-web
```

`-S` checks for a duplicate before adding. Do not use `-A`, which adds without checking.

Find accounts that allow unconstrained delegation, which you should review:

```powershell
Get-ADComputer -Filter {TrustedForDelegation -eq $true} -Properties TrustedForDelegation
Get-ADUser -Filter {TrustedForDelegation -eq $true} -Properties TrustedForDelegation
```

Domain controllers will appear in the computer list. Anything else needs a reason.

Set up RBCD so the front end `WEB01` may delegate to the file server `FS01`, then read the setting back:

```powershell
Set-ADComputer FS01 -PrincipalsAllowedToDelegateToAccount (Get-ADComputer WEB01)
Get-ADComputer FS01 -Properties PrincipalsAllowedToDelegateToAccount
```

Then check the result in the Security log on the domain controller: the front end's requests for the back-end service ticket are event 4769 entries.

### Common mistakes

- Registering the SPN on the wrong account. The ticket is then encrypted with the wrong key and the service cannot read it.
- Adding an SPN with `-A` and creating a duplicate that breaks authentication for the service.
- Turning on unconstrained delegation because "the double hop does not work" instead of using constrained delegation or RBCD.
- Forgetting that delegation fails for accounts that are marked sensitive or are in Protected Users. That is the intended behaviour, not a fault.
- Changing an SPN or delegation setting and testing straight away. Clients cache tickets, so run `klist purge` on the test client first.

### Key ideas

- An SPN names a service and belongs to exactly one account, whose key encrypts the tickets for it.
- Register with `setspn -S`, which checks for duplicates, and register what the client actually requests.
- Delegation lets a front end act as the user toward a back end, which solves the double hop.
- Unconstrained delegation hands over the user's TGT and is dangerous. Constrained delegation lists the allowed back ends on the front end. RBCD lets the back end decide.
- Sensitive accounts and Protected Users members are never delegated.

### Key terms

- **SPN**: the name a client uses to ask for a ticket for a service, registered on the service's account.
- **Delegation**: letting a service use a user's identity to reach another service.
- **Double hop**: the case where a user's identity must pass from a client to a service and on to a second service.
- **Constrained delegation**: delegation limited to a listed set of services.
- **RBCD**: constrained delegation controlled by the back-end service's account instead of the front end's.
- **Protected Users**: a security group whose members cannot be delegated and get stricter Kerberos protections.
