# Module 57: Windows Platform Security Lifecycle

Windows security is not a state you reach once. Microsoft retires old certificates, weak encryption and unsafe defaults on a published schedule, and each retirement can break something in your environment on the day it is enforced. This module teaches you to see those changes coming, measure what would break, and fix it before the enforcement date, the way a careful administrator works.

## Lesson 1: Secure Boot certificate rollover and DBX updates

**Secure Boot** checks that each piece of boot software is signed by a certificate the firmware trusts. The trusted certificates live in firmware variables, and several of the original 2011 Microsoft certificates are reaching the end of their life, so they must be replaced with newer ones.

### Key ideas
- The firmware keeps databases: **PK** (platform key), **KEK** (key exchange keys), **db** (allowed signers) and **dbx** (the revocation list of blocked signers and hashes).
- Microsoft's 2011-era certificates in these databases expire on a schedule that starts in 2026. Replacement certificates dated 2023 are rolled out through Windows updates and, on some devices, firmware updates from the manufacturer.
- Machines keep booting after a certificate expires, because firmware does not check the clock the same way. The risk is that a device without the new certificates cannot receive future boot security fixes, and may later fail to boot newly signed media.
- **DBX updates** add known-vulnerable boot components to the revocation list. Applying them is a security gain, but it can stop old boot media and some recovery tools from working.
- The update touches firmware variables, so it can behave differently on different hardware, virtual machines and firmware versions. Test every hardware model.
- Make sure BitLocker recovery keys are backed up before changing boot configuration, since changes to Secure Boot state can trigger a recovery prompt.

### In practice
- Check that Secure Boot is on and see the current state:

```powershell
Confirm-SecureBootUEFI
[System.Text.Encoding]::ASCII.GetString((Get-SecureBootUEFI db).Bytes) -match 'Windows UEFI CA 2023'
```

- Read the Secure Boot servicing events in the System log from the `TPM-WMI` source and the Secure Boot status registry values under `HKLM\SYSTEM\CurrentControlSet\Control\SecureBoot`. Microsoft documents the exact event IDs and registry keys for the rollout, so use its current guidance to build your inventory.
- Build an inventory by model: which have the new certificates, which are waiting on a firmware update from the vendor, and which are virtual machines whose host needs updating.
- Roll out in rings: Test hardware first, then Pilot, then Broad, and keep the old bootable recovery media until you have tested replacements.

### Common mistakes
- Assuming the expiry date means machines stop booting that day.
- Updating without BitLocker recovery keys backed up.
- Testing on one hardware model and rolling out to all.
- Forgetting virtual machines, whose templates and hosts carry their own firmware variables.

### Key terms
- **Secure Boot**: firmware feature that only runs boot software signed by trusted certificates.
- **KEK, db, dbx**: the firmware databases of key exchange keys, allowed signers and revoked signers.
- **Certificate rollover**: replacing an expiring certificate with a new one.
- **Revocation list (DBX)**: the list of boot components the firmware must refuse.

## Lesson 2: Kerberos RC4 and NTLM deprecation planning

Kerberos tickets and NTLM authentication are the two ways a Windows client proves who it is. Both have older, weaker forms that Microsoft is working to switch off, and both can still be hiding in old applications and devices.

### Key ideas
- Kerberos tickets are encrypted with a type the client and the domain controller agree on. **AES128 and AES256** are strong. **RC4** is the old type, and it is the one attackers prefer to crack.
- Microsoft has announced that domain controllers will stop issuing RC4-encrypted tickets by default in a coming update. Accounts that only support RC4 will then fail to authenticate.
- An account is RC4-only when its `msDS-SupportedEncryptionTypes` attribute says so, or when it has no AES keys because its password has not been changed since AES was enabled, which affects very old accounts.
- Some old devices, appliances and software (older storage appliances and some Java or Unix Kerberos clients) only use RC4. They are the usual cause of breakage.
- **NTLM** is the older challenge-response protocol. Microsoft has announced a path to turn it off by default in future Windows releases, while adding replacements such as IAKerb and a local KDC for cases where Kerberos cannot reach a domain controller.
- The method is the same for both: **audit first**, find who still uses the old protocol, fix or replace them, and only then restrict.

### In practice
- Find RC4 tickets in the Security log of domain controllers. Event 4769 (service ticket) has a ticket encryption type: `0x17` means RC4, `0x11` and `0x12` mean AES128 and AES256.

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4769} -MaxEvents 5000 |
  Where-Object { $_.Message -match 'Ticket Encryption Type:\s+0x17' } |
  Select-Object TimeCreated, @{n='Detail';e={$_.Message.Split("`n")[0..12] -join ' '}} -First 20
```

- Check which accounts have an explicit setting:

```powershell
Get-ADUser -Filter * -Properties msDS-SupportedEncryptionTypes |
  Where-Object { $_.'msDS-SupportedEncryptionTypes' -and $_.'msDS-SupportedEncryptionTypes' -band 4 }
```

- For NTLM, turn on auditing with the Group Policy settings under **Network security: Restrict NTLM**, then read the NTLM Operational log (**Applications and Services Logs > Microsoft > Windows > NTLM > Operational**) to see which clients and servers still use it.
- For each finding, record the owner, the fix (update the software, set AES on the account, reset the password so AES keys exist) and a date.

### Common mistakes
- Blocking RC4 or NTLM before auditing.
- Resetting a service account password in a hurry and breaking the service that stores the old one.
- Forgetting trusts and other domains, which have their own encryption settings.
- Assuming a modern server means a modern client: the weak link is often an appliance.

### Key terms
- **RC4**: an old encryption type for Kerberos tickets, now considered weak.
- **AES**: the modern Kerberos encryption types, AES128 and AES256.
- **NTLM**: the older challenge-response authentication protocol.
- **Audit mode**: logging what would be blocked without blocking it.

## Lesson 3: LDAP signing and channel binding enforcement

**LDAP** is the protocol that applications use to read and change Active Directory. Without signing, an attacker positioned on the network can alter or relay LDAP traffic. Two controls close this: **LDAP signing** and **LDAP channel binding**.

### Key ideas
- **LDAP signing** makes each LDAP message carry a signature, so tampering is detected. Clients that bind without signing are called **unsigned binds**, and **simple binds over port 389** send the password in clear text.
- **Channel binding** ties the authentication to the TLS connection, so a relayed login cannot be reused on another connection. It applies to LDAPS and to LDAP with StartTLS.
- Domain controllers have a setting for LDAP server signing: **None**, **Negotiate signing**, or **Require signing**. They also have a channel binding setting: Never, When supported, or Always.
- Microsoft has been moving the defaults toward enforcement, and Windows Server 2025 domain controllers ship with stronger defaults than older ones. A domain with mixed versions still depends on your own policy.
- Enforcing without checking is how outages happen: old printers, scanners, Linux integrations and homegrown applications often make unsigned binds.
- The safe method is **log, find, fix, enforce**.

### In practice
- Turn on the diagnostic logging for LDAP interface events on each domain controller, then read the **Directory Service** log:

```powershell
reg add "HKLM\SYSTEM\CurrentControlSet\Services\NTDS\Diagnostics" /v "16 LDAP Interface Events" /t REG_DWORD /d 2 /f
Get-WinEvent -FilterHashtable @{LogName='Directory Service'; Id=2889} -MaxEvents 200 |
  Select-Object TimeCreated, @{n='Client';e={$_.Properties[0].Value}}, @{n='Account';e={$_.Properties[1].Value}}
```

- Event **2889** names each client that made an unsigned or clear-text bind. Event **2887** is a daily summary of how many occurred. Channel binding problems appear in events **3039**, **3040** and **3041**.
- Fix each client: turn on signing or switch to LDAPS in the application's settings, replace what cannot be fixed.
- When the events have stopped for a full business cycle (a month-end, for example), enforce through Group Policy on the domain controllers: **Domain controller: LDAP server signing requirements = Require signing**, and the channel binding policy set to **When supported**, then **Always**.
- Keep the event log watch on after enforcement. A failed bind now shows as a failure for the application, so tell the application owners the date.

### Common mistakes
- Setting "Require signing" on a Friday without the 2889 evidence.
- Only reading one domain controller's log. Clients may use any.
- Fixing clients but leaving a DC running an old policy.
- Forgetting to give application owners the date.

### Key terms
- **LDAP signing**: message signatures on LDAP traffic.
- **Channel binding**: tying authentication to the TLS channel it travels on.
- **Unsigned bind**: an LDAP login without a signed session.
- **LDAPS**: LDAP over TLS, normally on port 636.

## Lesson 4: SMB hardening

**SMB** is the protocol for file shares and many other Windows services. It is also a favourite route for attackers moving between machines, so hardening it removes an easy path.

### Key ideas
- **SMB 1** is obsolete and unsafe, and should be removed. It is not installed by default on current Windows, but old systems may still need it.
- **SMB signing** proves messages were not changed on the way. Recent Windows client and server versions turn on stronger signing defaults, which can break connections to old third-party devices that cannot sign.
- **SMB encryption** protects the data itself, at some performance cost. It is set per share or per server.
- **SMB over QUIC** lets clients reach a file server over the internet without a VPN, using TLS 1.3 on UDP port 443, on supported editions.
- Windows has controls to limit NTLM in SMB and to limit which servers a client may talk to, which reduce credential theft and relay.
- As always, audit first. Use the audit settings to see who uses SMB 1 and who connects without signing.

### In practice
- See the server configuration:

```powershell
Get-SmbServerConfiguration | Select-Object EnableSMB1Protocol, RequireSecuritySignature, EncryptData, RejectUnencryptedAccess
```

- Audit SMB 1 first, then remove it:

```powershell
Set-SmbServerConfiguration -AuditSmb1Access $true -Force
Get-WinEvent -LogName 'Microsoft-Windows-SMBServer/Audit' -MaxEvents 50
Disable-WindowsOptionalFeature -Online -FeatureName SMB1Protocol -NoRestart
```

- Require signing, and encrypt a sensitive share:

```powershell
Set-SmbServerConfiguration -RequireSecuritySignature $true -Force
Set-SmbShare -Name Finance -EncryptData $true -Force
```

- Check the clients currently connected and the dialect they use with `Get-SmbConnection` and `Get-SmbSession`.
- For any device that cannot sign, record an exception with an owner and a replacement date.

### Common mistakes
- Removing SMB 1 without auditing, then breaking a scanner.
- Requiring encryption on every share without testing performance.
- Applying the change to file servers and forgetting domain controllers, where SYSVOL is an SMB share.
- Leaving exceptions with no owner or end date.

### Key terms
- **SMB signing**: message integrity for SMB traffic.
- **SMB encryption**: encrypting SMB data in transit.
- **SMB over QUIC**: SMB carried over QUIC, for access without a VPN.
- **Dialect**: the version of SMB two machines agree to use.

## Lesson 5: Tracking Microsoft enforcement changes

Each change in this module follows the same life cycle: Microsoft announces it, ships an opt-in setting, changes the default, and finally enforces it. Missing the announcement is how an outage reaches you. This lesson is about building the habit and the register that keeps you ahead.

### Key ideas
- Treat enforcement changes as a **register**: change, announced date, phases, what breaks, owner, status. The register is more useful than any single article.
- Phases usually run **audit**, **opt-in enforcement**, **default enforcement** and **no way back**. Plan to finish before the default phase.
- Sources to follow: the Windows message center and Windows release health, the Microsoft Learn documentation for each feature, the Windows IT Pro and Security blogs, and the knowledge base article in each monthly update that changes behaviour.
- Dates move. Never copy a date into your register without a link to its source, and revisit each entry every month.
- Each item needs the same evidence: an event or a query that finds the affected systems, so progress is a number, not a feeling.
- Test in your Test ring before the monthly update reaches Broad (see module 48).

### In practice
- Create a table with these columns and fill it for the items in this module:

| Change | Phase now | Enforcement date (source) | Detection | Owner | Status |
|---|---|---|---|---|---|
| Secure Boot certificates | rollout | see Microsoft guidance | Secure Boot servicing events | Endpoint team | in progress |
| Kerberos RC4 | audit | see Microsoft guidance | event 4769, type 0x17 | AD team | audit |
| LDAP signing | audit | see Microsoft guidance | event 2889 | AD team | audit |
| SMB 1 and signing | audit | see Microsoft guidance | SMB audit log | Server team | audit |

- Review the register at the start of every Patch Tuesday cycle, and after each Microsoft announcement.
- Write a one-page notice for application owners for each item: what changes, the date, what to do and who to ask.
- When the date arrives, record the final result: how many findings remained and how many exceptions are accepted.

### Common mistakes
- Relying on memory instead of a register.
- Copying dates without sources.
- Treating "default on" as the deadline and starting on that day.
- No owner for an item.

### Key terms
- **Enforcement date**: when a setting changes from optional to mandatory.
- **Register**: the maintained list of changes, dates, owners and status.
- **Phase**: a stage of a rollout, such as audit or enforcement.
- **Exception**: a documented, time-limited reason something is not yet compliant.
