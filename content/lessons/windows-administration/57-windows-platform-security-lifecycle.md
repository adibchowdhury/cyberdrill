# Module 57: Windows Platform Security Lifecycle

Windows security is not a state you reach once. Microsoft retires old certificates, weak encryption and unsafe defaults on a published schedule, and each retirement can break something in your environment on the day it is enforced. This module teaches you to see those changes coming, measure what would break, and fix it before the enforcement date, the way a careful administrator works.

## Lesson 1: Secure Boot certificate rollover and DBX updates

Every time a computer starts, something has to decide whether the software that runs first can be trusted. If an attacker slips a malicious program into the earliest stage of start-up, it runs before Windows, before antivirus and before any sign-in, so nothing can see it. **Secure Boot** is the defence against that. It depends on certificates, and certificates expire. In this lesson you will learn how Secure Boot decides what to trust, why Microsoft's original certificates are being replaced in 2026, what that means for the machines you look after, and how to check and plan the change.

### How Secure Boot decides what to trust

Modern computers use **UEFI** firmware, the small program on the motherboard that runs first and starts the operating system. Secure Boot is a UEFI feature: before the firmware runs a piece of boot software, such as the Windows boot loader, it checks that the software carries a **digital signature** from a signer it trusts. A signature is a value made with a private key that only the publisher holds, and anyone with the matching **certificate** (which contains the public key) can verify it. Software that is unsigned, tampered with or signed by a stranger is refused.

The firmware stores its trust decisions in four databases that live in firmware variables, not on the disk. The **PK** (platform key) belongs to the device maker and controls who may change the other databases. The **KEK** (key exchange keys) lists the certificates allowed to update the allowed and blocked lists. The **db** is the list of certificates and hashes that are allowed to boot. The **dbx** is the revocation list: signers and specific files that must be refused even if they were once trusted. When Windows installs a newer boot loader or a security fix to the boot chain, it needs the right certificate in these databases to prove the update is genuine.

### Why the certificates are changing

Microsoft's original certificates in these databases date from 2011, and they have a fixed life. Microsoft's own support documentation gives these expiry dates: the Microsoft Corporation KEK CA 2011 (which signs updates to the db and dbx) on 24 June 2026, the Microsoft UEFI CA 2011 (which signs third-party boot loaders and option ROMs) on 27 June 2026, and the Microsoft Windows Production PCA 2011 (which signs the Windows boot loader) on 19 October 2026. Each has a 2023 replacement: Microsoft Corporation KEK 2K CA 2023, Microsoft UEFI CA 2023 together with Microsoft Option ROM UEFI CA 2023, and Windows UEFI CA 2023. By the time you read this, those dates have passed, so this is now a job of finishing the rollover on every machine.

The important point is what expiry does and does not do. Devices without the new certificates keep booting and running, and ordinary Windows updates still install. The firmware does not stop on an expired date the way a web browser does. The danger is quieter: a device that does not have the 2023 certificates can no longer receive new early-boot protections, such as boot manager updates, DB and DBX updates, revocation entries and fixes for boot-level vulnerabilities. It also may not be able to start newly signed boot media. Such a machine runs as normal but slowly falls behind on the one layer that no antivirus can see.

### How the new certificates arrive

Microsoft says it will manage the update for a significant portion of Windows devices, and most devices should receive the new certificates automatically. Many manufacturers provide firmware updates where they are needed, and both the db and the KEK have to be updated. Organisations that manage their own updates get separate Microsoft guidance. Virtual machines add a wrinkle: each VM carries its own firmware variables, usually copied from a template, so a VM's certificates depend on the template and the hypervisor, not just on Windows Update inside the guest.

**DBX updates** are a separate stream. They add known-vulnerable boot components to the revocation list so the firmware refuses them. This is a clear security gain, but it can stop old boot media, imaging tools and some recovery discs from starting, because the revoked component may be what they use. Treat a DBX update as a change that needs testing, not a background patch.

Because the update changes firmware variables, behaviour differs between hardware models and firmware versions. Microsoft's page names BitLocker hardening among the scenarios that depend on Secure Boot trust. Firmware changes can also make BitLocker, which seals its key to the boot measurements (module 54), ask for its recovery key, although the Microsoft page opened for this check does not say so. Back up recovery keys before you begin as a precaution.

### Checking a machine and planning the rollout

Start by seeing the state of one machine:

```powershell
Confirm-SecureBootUEFI
[System.Text.Encoding]::ASCII.GetString((Get-SecureBootUEFI db).Bytes) -match 'Windows UEFI CA 2023'
```

Run both from an elevated PowerShell window. `Confirm-SecureBootUEFI` returns `True` if Secure Boot is on and `False` if it is off. On a computer that is not running UEFI firmware it prints `Cmdlet not supported on this platform`. The second command reads the raw contents of the allowed-signers database and checks whether the text `Windows UEFI CA 2023` appears in it, which tells you whether the new Windows certificate has been added. Microsoft also documents Secure Boot servicing events in the System log and status values under `HKLM\SYSTEM\CurrentControlSet\Control\SecureBoot`; use Microsoft's current article for the exact event IDs and value names when you build your inventory, because they are updated as the rollout proceeds.

Then plan like any change. Build a list by hardware model: which already have the new certificates, which wait on a vendor firmware update, and which are virtual machines whose host or template needs updating. Roll out in **rings**: a small Test group first, a Pilot group of a few real users next, then Broad. Keep the old bootable recovery media until you have tested replacements that carry the new signatures.

### In practice

- Inventory by model: for each of your 12 laptop and server models, run the `db` check on one machine and record the answer in a table. Models that say `False` go on a vendor-firmware list.
- Before the pilot ring, confirm that every pilot laptop's BitLocker recovery key is in Active Directory or Entra ID. A recovery screen after a firmware change is expected, not an incident.
- A technician's USB recovery stick no longer boots after a DBX update. Rebuild the stick from current media instead of removing the update.

### Common mistakes

- Assuming the expiry date means machines stop booting that day.
- Updating without BitLocker recovery keys backed up.
- Testing on one hardware model and rolling out to all.
- Forgetting virtual machines, whose templates and hosts carry their own firmware variables.

### Key ideas

- Secure Boot lets firmware run only boot software signed by certificates in its db, and refuses anything in its dbx.
- Microsoft's 2011 certificates expired in June and October 2026; 2023 certificates replace them.
- Machines keep booting, but without the new certificates they miss future boot security updates.
- DBX updates revoke vulnerable boot components and can break old boot media.
- Inventory by model, back up BitLocker keys, and roll out in rings.

### Key terms

- **Secure Boot**: firmware feature that only runs boot software signed by trusted certificates.
- **KEK, db, dbx**: the firmware databases of key exchange keys, allowed signers and revoked signers.
- **Certificate rollover**: replacing an expiring certificate with a new one.
- **Revocation list (DBX)**: the list of boot components the firmware must refuse.
- **Ring**: a stage of a rollout, from a small test group to everyone.

## Lesson 2: Kerberos RC4 and NTLM deprecation planning

When a user opens a file share, their computer has to prove to the file server who they are without sending the password across the network. In an Active Directory domain this is done mostly by **Kerberos**, and where Kerberos cannot be used, by an older protocol called **NTLM**. Both have a modern form and an old, weak form, and both can hide in old applications. In this lesson you will learn what each protocol does, why the old forms are being switched off, how to find who still uses them, and how to plan the change without causing an outage.

### How Kerberos tickets work

Kerberos works with **tickets**. When a user signs in, a domain controller (acting as the **Key Distribution Center**, or KDC) gives the user a ticket-granting ticket. When the user later wants to reach a service, such as a file server, the computer shows that ticket to the KDC and receives a **service ticket** for that server. The user's password is never sent. The service ticket is encrypted using a key derived from the service account's password, so only that service can read it.

Which encryption is used is negotiated between the client and the domain controller. **AES128** and **AES256** are the strong, modern types. **RC4** is the old type, and it is the one that attackers prefer: in an attack known as Kerberoasting, an attacker with any domain account requests service tickets for service accounts, copies them away and tries guesses at the password offline until the ticket decrypts. RC4 tickets are much faster to crack than AES ones, so every RC4 ticket in your domain is a weakness.

### What is changing and why accounts fail

After Windows updates released on or after 8 November 2022 (CVE-2022-37966), domain controllers began defaulting to AES for accounts that had no explicit encryption setting. Microsoft's support article KB5073381 (about CVE-2026-20833) sets out the next step. Updates released on or after 13 January 2026 added KDCSVC audit events that warn about RC4 dependencies. From updates released on or after 14 April 2026, domain controllers assume only AES for accounts that have no explicit `msDS-SupportedEncryptionTypes` value (the domain default `DefaultDomainSupportedEncTypes` becomes `0x18`, meaning AES128 and AES256), unless an administrator set it earlier. The article gives July 2026 as the month the rollback option, the `RC4DefaultDisablementPhase` registry value, is removed. A service that still needs RC4 must have RC4 set explicitly in its own attribute. Those dates have passed, so a domain controller you have patched is already enforcing this. Because the article is updated, read it for the current state. Windows Server 2025 domain controllers also no longer issue RC4 ticket-granting tickets, so a legacy device that can only do RC4 cannot use Kerberos against them.

Accounts end up RC4-only for a few reasons. The account attribute `msDS-SupportedEncryptionTypes` is a number whose bits say which types are allowed: 4 means RC4, 8 means AES128 and 16 means AES256, so `28` is all three and `4` is RC4 only. If the attribute is empty, the domain falls back to a domain-wide default. Very old accounts, created before Windows Server 2003 supported AES, may never have had their password changed since, so they have no AES keys at all; resetting the password creates them. And some old devices and software, such as older storage appliances and some Java or Unix Kerberos clients, can only do RC4. These are the usual source of breakage when RC4 is switched off.

### NTLM and where it is going

**NTLM** is an older challenge-response protocol: the server sends a random challenge, the client answers with a value computed from the password hash, and the domain controller checks it. It is still supported and is required for workgroup computers and local sign-in on non-domain-controllers, and some applications still use it. It is weaker than Kerberos because it cannot check who the server is, and captured NTLM exchanges can be relayed to other servers. Microsoft has said it intends to disable NTLM by default, not remove it, in the next major Windows client and server releases, and is adding replacements, such as IAKerb and a local KDC, for the cases where Kerberos cannot reach a domain controller. No release date has been given. As with RC4, treat announcements as a signal to start now, and read Microsoft's current documentation for the schedule.

### The method: audit, find, fix, restrict

Both changes follow the same safe order. First **audit**: log who uses the weak protocol without blocking anyone. Then find the owners, fix or replace what you can, and only then restrict.

For RC4, domain controllers log Kerberos ticket requests in the Security log: event 4768 for the initial ticket and 4769 for service tickets. The ticket encryption type is in the event: `0x17` is RC4, `0x11` is AES128 and `0x12` is AES256. Microsoft publishes scripts for this in its Kerberos-Crypto repository on GitHub (`List-AccountKeys.ps1` and `Get-KerbEncryptionUsage.ps1`, the second with an `-Encryption RC4` filter), which are easier to use at scale than reading events by hand. After the April 2026 change, the System log on the domain controller also records KDCSVC events: 201 and 202 warn about RC4 dependencies and become errors 203 and 204 when RC4 is no longer assumed.

### In practice

- Pull recent service-ticket events from a domain controller and keep those with RC4:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4769} -MaxEvents 5000 |
  Where-Object { $_.Message -match 'Ticket Encryption Type:\s+0x17' } |
  Select-Object TimeCreated, @{n='Detail';e={$_.Message.Split("`n")[0..12] -join ' '}} -First 20
```

This reads the last 5,000 4769 events, keeps the ones whose message shows type `0x17`, and prints the time and the first lines of each. Run it on every domain controller, because a client may talk to any of them.

- List accounts that have RC4 turned on in their settings:

```powershell
Get-ADUser -Filter * -Properties msDS-SupportedEncryptionTypes |
  Where-Object { $_.'msDS-SupportedEncryptionTypes' -and $_.'msDS-SupportedEncryptionTypes' -band 4 }
```

The `-band 4` test checks whether the RC4 bit is set. Accounts with no value are not shown, so also check the domain default.

- For NTLM, turn on auditing with the policies under **Network security: Restrict NTLM**, then read the NTLM log under **Applications and Services Logs > Microsoft > Windows > NTLM > Operational** to see which clients and servers still use it.
- For each finding, record the owner, the fix (update the software, enable AES on the account, reset the password so AES keys exist) and a date.

### Common mistakes

- Blocking RC4 or NTLM before auditing.
- Resetting a service account password in a hurry and breaking the service that stores the old one.
- Forgetting trusts and other domains, which have their own encryption settings.
- Assuming a modern server means a modern client: the weak link is often an appliance.

### Key ideas

- Kerberos uses tickets encrypted with a type both sides support; AES is strong and RC4 is weak and crackable offline.
- Microsoft is moving domain controllers from assuming RC4 to AES; accounts that only work with RC4 will fail.
- `msDS-SupportedEncryptionTypes` bits show what an account allows; a missing AES key means a password reset is needed.
- NTLM is the older fallback and is being phased out; both changes follow audit, find, fix, then restrict.

### Key terms

- **RC4**: an old encryption type for Kerberos tickets, now considered weak.
- **AES**: the modern Kerberos encryption types, AES128 and AES256.
- **Kerberoasting**: an attack that cracks service tickets offline to recover service account passwords.
- **NTLM**: the older challenge-response authentication protocol.
- **Audit mode**: logging what would be blocked without blocking it.

## Lesson 3: LDAP signing and channel binding enforcement

Almost everything in an Active Directory domain asks the directory questions: which groups a user belongs to, whether a computer account exists, what an email address is. **LDAP**, the Lightweight Directory Access Protocol, is how applications ask. Printers use it to look up a user, Linux servers use it to sign people in, and homegrown applications use it for contact lists. Because it is so widely used, it is a target. This lesson explains the two attacks that an unprotected LDAP connection allows, the two settings that stop them, and how to turn them on without breaking the printers.

### What can go wrong with plain LDAP

Before an LDAP client can ask questions it has to **bind**, which is LDAP's word for signing in. There are two ways to bind without protection. A **simple bind** sends the user name and password as they are, so on a normal connection to port 389 the password crosses the network in clear text for anyone watching to read. A **SASL bind** (using Kerberos, NTLM or Negotiate) is safer for the password, but if the client does not ask for **signing**, nothing stops an attacker sitting between client and server from changing the messages in transit or replaying the login on another connection.

Microsoft's documentation describes both risks: unsigned traffic is open to replay attacks, where an intruder captures the authentication and reuses it to impersonate the user, and to man-in-the-middle attacks, where an intruder alters packets and forwards them so that the directory server acts on forged requests.

### The two controls

**LDAP signing** makes every message carry a signature, so any alteration is detected and the server can refuse unsigned binds. The domain controller setting is **Domain controller: LDAP server signing requirements**, with the choices **None** and **Require signing**. Clients have their own setting, **Network security: LDAP client signing requirements**, where **Negotiate signing** asks for signing when the server supports it and **Require signing** refuses to talk to a server that cannot. Setting it to **Require signing** makes the domain controller reject SASL binds that do not sign and simple binds on connections that are not encrypted with TLS.

**LDAP channel binding** applies when the connection is encrypted with TLS, either **LDAPS** (LDAP over TLS, normally on port 636) or LDAP with StartTLS. It ties the authentication to the particular TLS connection it happened on, using a **channel binding token**. An attacker who relays a captured login onto a different connection cannot reproduce the token, so the relay fails. The domain controller policy is **Domain controller: LDAP server channel binding token requirements**, with the values **Never**, **When supported** and **Always**, which correspond to 0, 1 and 2 in the registry value `LdapEnforceChannelBinding`. When supported accepts clients that send a token and tolerates ones that do not; Always rejects any bind without a valid token.

The defaults differ between Windows Server versions and updates, and a domain with domain controllers of mixed ages is governed by what you configure, so do not assume the safe value is already set. Check the current policy on each domain controller, and note that a laptop's own setting does not matter here: these two policies are about what the server will accept, so they are set where the directory runs.

### Enforce safely: log, find, fix, enforce

It is tempting to read the two risks above and enforce straight away, because the security argument is clear. The problem is not the argument but the unknown: nobody can say in advance which of your devices bind unsafely. A printer installed years ago, a monitoring tool and a script written by a departed colleague can all be doing it. Enforcement changes those from silent to broken.

Turning on **Require signing** without looking first is a classic way to cause an outage, because old multifunction printers, scanners, Linux integrations and in-house applications often make unsigned or clear-text binds, and they will simply stop working. The safe order has four steps, and the reason for each is that it turns a guess about what will break into a list of named systems.

1. **Log.** Each domain controller writes event 2887 once every 24 hours with a count of unsigned and clear-text binds it accepted. To see who is making them, raise the logging level so that event 2889 is written for each one, naming the client's address and the identity it tried to use.
2. **Find.** Collect the events from every domain controller for a full business cycle, long enough to include a month-end or any batch job that runs rarely.
3. **Fix.** For each client, switch the application to signing or to LDAPS, or replace it if it cannot.
4. **Enforce.** When the events have stopped for the whole period, set the policies, and keep watching. After enforcement, event 2888 records the binds that were rejected.

Enforcement also has to reach every domain controller, because each one applies its own policy. Put the setting in the **Default Domain Controllers Policy** or a GPO linked to the Domain Controllers OU, not in a policy for member servers. You can check a result without waiting for a complaint by attempting a simple bind over port 389 with the `ldp.exe` tool: once signing is required, the bind fails with the message "Strong Authentication Required", which shows the requirement is active.

### In practice

- Turn on detailed logging on a domain controller and list the offending clients:

```powershell
reg add "HKLM\SYSTEM\CurrentControlSet\Services\NTDS\Diagnostics" /v "16 LDAP Interface Events" /t REG_DWORD /d 2 /f
Get-WinEvent -FilterHashtable @{LogName='Directory Service'; Id=2889} -MaxEvents 200 |
  Select-Object TimeCreated, @{n='Client';e={$_.Properties[0].Value}}, @{n='Account';e={$_.Properties[1].Value}}
```

The first command sets the diagnostic level for LDAP interface events to 2, which is what makes event 2889 appear. The second reads the last 200 such events and shows the time, the client address and the identity. Run both on every domain controller.

- For channel binding, events 3039 (a bind over TLS failed the channel binding check), 3040 (a daily count of unprotected binds when the policy is Never) and 3041 (a reminder to enforce, when the policy is Never) show who would break.
- Enforce through Group Policy on the domain controllers: **Domain controller: LDAP server signing requirements** to **Require signing**, and the channel binding requirement to **When supported**, then **Always** after a quiet period.
- Give application owners the enforcement date in writing, and afterwards keep watching the logs, because a bind that used to succeed now fails and the application owner will call you.

### Common mistakes

- Setting "Require signing" on a Friday without the 2889 evidence.
- Only reading one domain controller's log. Clients may use any.
- Fixing clients but leaving a domain controller running an old policy.
- Forgetting to give application owners the date.

### Key ideas

- Unsigned LDAP binds and clear-text simple binds allow tampering, replay and password capture.
- LDAP signing protects each message; channel binding ties a login to the TLS connection it used.
- Events 2887 and 2889 show who makes unsafe binds; 3039 to 3041 cover channel binding.
- Log, find, fix, then enforce, across all domain controllers and a full business cycle.

### Key terms

- **LDAP signing**: message signatures on LDAP traffic.
- **Channel binding**: tying authentication to the TLS channel it travels on.
- **Unsigned bind**: an LDAP login without a signed session.
- **LDAPS**: LDAP over TLS, normally on port 636.

## Lesson 4: SMB hardening

**SMB** (Server Message Block) is the protocol Windows uses for file shares, printer sharing and a good deal of behind-the-scenes work, including the SYSVOL share on domain controllers that delivers Group Policy. Because it is everywhere and reaches many machines, it is also one of the routes attackers use to move from one computer to the next. In this lesson you will learn what the main SMB protections are, what changed in the newest Windows versions, and how to turn them on without cutting off the old scanner in the corner.

### Three layers of protection

Think of SMB security as three layers. The first is **which version of the protocol** is allowed. **SMB 1** is the original protocol from the 1980s and 1990s, has serious known weaknesses and has been the route for major worm outbreaks. Microsoft does not install it by default on any edition of Windows 11 or on Windows Server 2019 through 2025, and a preview of the next Windows Server removes it altogether. Windows 10 does not install it by default either, except in Home and Pro. If a device still needs it, Microsoft's advice is to update the device rather than reinstall SMB 1.

The second layer is **SMB signing**, which proves that a message was not changed between the sender and receiver and that it came from a party that knows the session key. It defeats tampering and relay attacks that steal credentials. Before Windows 11 24H2 and Windows Server 2025, signing was required by default only for connections to SYSVOL and NETLOGON and for clients of domain controllers. From those versions on, all outbound and inbound SMB connections are required to be signed by default, and guest fallback, where a user reaches a server without credentials, is disabled. This is the biggest practical change in the module: the new defaults can break connections to workgroup computers, guest shares and third-party devices that cannot sign. Microsoft's guidance is not to turn signing off to get around this, but to enable it on the remote server or replace the device.

The third layer is **SMB encryption**, which scrambles the data in transit so that someone capturing network traffic, for example on a shared office network or a wireless link, sees only unreadable bytes. It costs some performance and is not on by default. You can require it for one share, for a whole server or, in the newer versions, for every outbound connection from a client. A client that requires encryption only connects to servers that support SMB 3.0 or later and encryption, which some third-party servers do not.

### Other protections to know about

These layers do not replace each other. Signing proves messages are genuine but leaves them readable, encryption hides them, and removing SMB 1 closes off an old protocol that offers neither. A file server that holds payroll data wants all three, while a share of public brochures may need only the first two.

Windows 11 24H2 and Windows Server 2025 add several features. An **authentication rate limiter** adds a delay of two seconds after each failed NTLM or local-KDC sign-in to the SMB server, so a guessing attack of 300 attempts per second becomes far slower. **NTLM blocking** lets the client refuse NTLM for outbound connections, pushing everything to Kerberos, with a list of exceptions. **Dialect management** lets you set a minimum SMB version, for example only 3.1.1, the newest and most secure dialect, and you can set the minimum and maximum separately on clients and servers. **SMB over QUIC** carries SMB over TLS 1.3 so that remote and mobile users can reach a file server through a firewall on port 443 without a VPN; it is available on all editions of Windows Server 2025.

### The method: audit first

As with every change in this module, measure before you restrict. Check the server's current settings first:

```powershell
Get-SmbServerConfiguration | Select-Object EnableSMB1Protocol, RequireSecuritySignature, EncryptData, RejectUnencryptedAccess
```

This prints whether SMB 1 is enabled, whether the server requires signing, whether it requires encryption for all shares, and whether it rejects unencrypted access. Then turn on SMB 1 auditing, which makes the server log every client that still uses it:

```powershell
Set-SmbServerConfiguration -AuditSmb1Access $true -Force
Get-WinEvent -LogName 'Microsoft-Windows-SMBServer/Audit' -MaxEvents 50
```

Microsoft's documentation says an entry with event ID 3000 appears in the `Microsoft-Windows-SMBServer\Audit` log each time a client attempts SMB 1. When the log stays quiet through a full business cycle, remove SMB 1 where it is installed:

```powershell
Disable-WindowsOptionalFeature -Online -FeatureName SMB1Protocol -NoRestart
```

The feature change finishes after a restart. On a server where SMB 1 is not installed, which is the default on Windows Server 2019 to 2025, there is nothing to remove, and `Get-SmbServerConfiguration | Select EnableSMB1Protocol` shows its state.

Now enforce the other layers. This requires signing on the server, and encrypts one sensitive share:

```powershell
Set-SmbServerConfiguration -RequireSecuritySignature $true -Force
Set-SmbShare -Name Finance -EncryptData $true -Force
```

Use `Get-SmbConnection` and `Get-SmbSession` to see which clients are connected and which dialect they use. For any device that cannot sign, record an exception with an owner and a replacement date, and do not leave it open-ended.

### In practice

- A scanner that saves to a file share stops working on a new Windows 11 24H2 laptop. The scanner does not support signing. The fix is a firmware update for the scanner or a replacement, not turning off signing on the laptops.
- On a domain controller, check that your SMB 1 clean-up included it, because SYSVOL is an SMB share and an old system that needs SMB 1 to read Group Policy will fail when it goes.
- To protect the Finance share on a file server, enable encryption on that share only, test with a client and look at the performance, then decide whether other shares need it.

### Common mistakes

- Removing SMB 1 without auditing, then breaking a scanner.
- Requiring encryption on every share without testing performance.
- Applying the change to file servers and forgetting domain controllers, where SYSVOL is an SMB share.
- Leaving exceptions with no owner or end date.

### Key ideas

- Protect SMB with three layers: no SMB 1, signing, and encryption where data is sensitive.
- Windows 11 24H2 and Windows Server 2025 require signing by default and disable guest fallback.
- Audit SMB 1 use with `AuditSmb1Access` and the SMB server audit log before removing it.
- Exceptions need an owner and an end date.

### Key terms

- **SMB signing**: message integrity for SMB traffic.
- **SMB encryption**: encrypting SMB data in transit.
- **SMB over QUIC**: SMB carried over QUIC, for access without a VPN.
- **Dialect**: the version of SMB two machines agree to use.
- **Guest fallback**: connecting to a server as a guest when credentials are refused.

## Lesson 5: Tracking Microsoft enforcement changes

The first four lessons were about four separate changes. A real administrator never has four changes; they have forty, arriving one at a time, each with its own date. If you track them in your head, one will slip, and you will find out when users cannot sign in. This lesson teaches the habit that prevents it: a **register** of enforcement changes, a regular review, and a rule about where dates come from.

### How an enforcement change unfolds

Microsoft rarely flips a switch without warning. Nearly every change in this module followed the same life cycle. First it is **announced**. Then it ships with logging only, so you can see what would break, which is the **audit** phase. Next the new behaviour becomes available as an **opt-in**, so you can enforce it early and safely on your own schedule. Then it becomes the **default**, so anyone who has not decided gets the new behaviour. Finally the setting to turn it off is removed, and there is no way back.

You can see this in the earlier lessons. SMB 1 was first deprecated, then not installed by default, then removed from the next server release. RC4 moved from default to audited to disabled as the default assumption. LDAP signing and channel binding were available as options for years before becoming expected. The best moment to act is the audit phase, because you can measure, fix and have no deadline pressure. The worst moment is the day after default enforcement, when users report it for you.

### The register

A **register** is a table you keep for these changes, with one row each. It answers the questions you will be asked: what is changing, which phase is it in now, when does it become mandatory and where did that date come from, how do you find the affected systems, who owns the fix and what is the status. The columns are the same for every item. This table uses the four changes from this module:

| Change | Phase now | Enforcement date (source) | Detection | Owner | Status |
| --- | --- | --- | --- | --- | --- |
| Secure Boot certificates | rollout | see Microsoft guidance | Secure Boot servicing events and the db check | Endpoint team | in progress |
| Kerberos RC4 | audit | see Microsoft guidance | event 4769, type 0x17 | AD team | audit |
| LDAP signing | audit | see Microsoft guidance | event 2889 | AD team | audit |
| SMB 1 and signing | audit | see Microsoft guidance | SMB audit log, event 3000 | Server team | audit |

The detection column matters most. Every item needs a query or event that finds the affected systems, so that progress is a number, such as "31 clients remaining", not a feeling.

### Dates, sources and where to look

Dates move. Microsoft has delayed and re-phased enforcement changes before, and a date you copied from a blog post last spring may be wrong. The rule is that no date goes into the register without a link or reference to its source, and every entry is reviewed again each month. If a source and your register disagree, the source wins.

Useful places to follow are the Windows message center and Windows release health pages for announcements, the Microsoft Learn page for each feature, the Windows IT Pro and security blogs for explanation, and the knowledge base article that comes with each monthly update, which lists behaviour changes. Make one person responsible for reading them, or share the job in rotation, and review the register at the start of every Patch Tuesday cycle and after each Microsoft announcement.

### Testing and communicating

A register is only useful if it changes what people do. Two habits connect it to the daily work of the team. First, treat the register as the agenda of a short monthly meeting with the owners named in it: each owner states the phase, the detection count and what is blocking them, and the meeting ends with every item having a next step and a date. Second, link each register row to a change record or ticket, so that the evidence of what you did, such as exports of the 2889 events or the SMB audit log before and after, is stored where an auditor can find it.

A change that is enforced by a monthly update reaches your machines when you deploy the update, so test it in your Test ring before it reaches Broad (module 48 covers the rings). This is what turns the audit phase into a real check: the Test ring shows you the new behaviour before everyone else.

For each item, write a one-page notice for application owners with four parts: what is changing, the date, what they need to do, and whom to ask. Send it when you start the audit, not when the date arrives. When the date does arrive, record the result: how many findings remain and how many exceptions you accept, each with an owner and an end date.

### In practice

- Open the register at the start of this month's Patch Tuesday review and check that every date has a source. Replace "see Microsoft guidance" with the actual date and a reference as soon as you have confirmed it.
- You find a new row: Microsoft has announced that a legacy protocol will be disabled by default in a future release. Add it, set the phase to "announced", name an owner and schedule a first audit.
- An application owner says they were never told. Show them the notice and date from the register, and agree a deadline for the fix.

### Common mistakes

- Relying on memory instead of a register.
- Copying dates without sources.
- Treating "default on" as the deadline and starting on that day.
- No owner for an item.

### Key ideas

- Enforcement changes follow announce, audit, opt-in, default and no way back; act during audit.
- A register lists each change with phase, dated and sourced enforcement date, detection method, owner and status.
- Review the register monthly, and never record a date without its source.
- Test in the Test ring, tell application owners early, and record the final result.

### Key terms

- **Enforcement date**: when a setting changes from optional to mandatory.
- **Register**: the maintained list of changes, dates, owners and status.
- **Phase**: a stage of a rollout, such as audit or enforcement.
- **Exception**: a documented, time-limited reason something is not yet compliant.
