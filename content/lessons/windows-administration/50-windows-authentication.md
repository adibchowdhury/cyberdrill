# Module 50: Windows Authentication

Earlier modules created users, groups and permissions. This module looks at what happens before a permission check: **authentication**, the step where Windows proves who is asking. Most "access denied" and "the password is wrong but I know it is right" tickets come from this step. You will learn the two protocols Windows uses inside a domain (Kerberos and NTLM), how LDAP fits in, how to follow a logon from start to finish, and how to read the evidence when it fails.

## Lesson 1: Kerberos

**Kerberos** is the default authentication protocol in an Active Directory domain. Instead of sending a password to every server, the user proves their identity once to a trusted third party, the **Key Distribution Center (KDC)**, and gets **tickets** to show to services. Every domain controller runs the KDC.

{{visual:kerberos-tickets}}

### Key ideas
- At logon the client sends an authentication request to the KDC (an **AS exchange**). The KDC replies with a **Ticket Granting Ticket (TGT)**. By default a TGT lasts 10 hours and can be renewed for up to 7 days.
- To use a service, such as a file share, the client presents the TGT and asks for a **service ticket** (a **TGS exchange**). It then gives that ticket to the service (an **AP exchange**). The service never sees the user's password.
- The KDC knows which service is which through **service principal names (SPNs)**, for example `cifs/HQ-FS01.corp.example.com`. An SPN is stored on the account that runs the service. For a domain-joined server, that is its computer account.
- Kerberos depends on **time**. If the client and the domain controller clocks differ by more than 5 minutes (the default), authentication fails.
- Kerberos needs the client to reach a domain controller on port 88 (TCP and UDP) and to find it through DNS.
- Kerberos works with a **name** that matches an SPN. Connecting by IP address usually cannot use Kerberos.

### In practice
- List the tickets in your session and clear them to force new ones:

```powershell
klist
klist purge
```

- See which SPNs an account holds, and look for duplicates in the forest (`-F` searches the whole forest; plain `-X` searches only the current domain):

```powershell
setspn -L HQ-FS01
setspn -F -X
```

- Find the domain controller your computer is using:

```powershell
nltest /dsgetdc:corp.example.com
```

Kerberos events appear in the Security log on the domain controller: **4768** is a TGT request and **4769** is a service ticket request.

### Common mistakes
- Ignoring clock problems. A virtual machine with a wrong clock breaks logons.
- Connecting to `\\192.168.10.20\share` and then wondering why Kerberos was not used.
- Registering the same SPN on two accounts. The KDC cannot choose, and the service fails.
- Testing a fix without running `klist purge`, so the old ticket hides the result.

### Key terms
- **KDC**: the domain controller service that issues tickets.
- **TGT**: the ticket that proves you logged on and lets you ask for service tickets.
- **Service ticket**: a ticket for one specific service.
- **SPN**: the name that identifies a service to the KDC.
- **Clock skew**: the difference between two computers' clocks.

## Lesson 2: NTLM

**NTLM** is the older **challenge-response** protocol. It still exists so that older systems and unusual cases keep working. The server sends a random challenge, the client answers it using a hash of the user's password, and the server checks the answer with a domain controller. The password itself never crosses the network.

### Key ideas
- Windows uses NTLM when Kerberos cannot work. The usual causes are: the client connects by IP address, the service has no SPN, the client is not joined to the domain, or no domain controller can be reached.
- **NTLMv2** is the current version. Older LM and NTLMv1 responses are weak and should be disabled.
- NTLM is weaker than Kerberos. The password hash works like the password inside the protocol, so a stolen hash can be reused (a **pass-the-hash** attack). It also costs a domain controller call on every connection, and it cannot do mutual authentication the way Kerberos can.
- Microsoft recommends moving away from NTLM. Do this carefully: **audit first**, then restrict.
- A server checks NTLM responses through the **Netlogon secure channel** to a domain controller. A broken secure channel makes NTLM logons fail.

### In practice
- Find out which protocol a logon used. In the Security log, event **4624** (successful logon) has an **Authentication Package** field that reads `Kerberos` or `NTLM`. Event **4776** is logged on the domain controller when it validates an NTLM credential.
- Check a computer's secure channel to the domain:

```powershell
Test-ComputerSecureChannel -Verbose
nltest /sc_verify:corp.example.com
```

- To find who still uses NTLM, turn on the audit settings under **Security Options**, such as **Network security: Restrict NTLM: Audit NTLM authentication in this domain**, and read the **NTLM** log under **Applications and Services Logs > Microsoft > Windows**.

### Common mistakes
- Blocking NTLM across the domain without auditing first. Printers, scanners and old applications stop working.
- Leaving LM and NTLMv1 enabled "for compatibility".
- Fixing the symptom with an IP address in a script, which forces NTLM.
- Assuming a user is "using Kerberos" without looking at the log.

### Key terms
- **NTLM**: the challenge-response protocol used when Kerberos cannot be.
- **Challenge-response**: proving knowledge of a secret without sending it.
- **Secure channel**: the trusted link between a member computer and a domain controller.
- **Pass-the-hash**: reusing a stolen password hash to authenticate.

## Lesson 3: LDAP

**LDAP (Lightweight Directory Access Protocol)** is how clients and applications read and change Active Directory. Authentication proves who you are. LDAP is also a way to ask the directory questions: "Which groups is this user in?" Many applications, such as web servers, VPNs and Linux systems, use LDAP to check a user against AD.

### Key ideas
- A domain controller listens for LDAP on port **389** and for LDAP over TLS (**LDAPS**) on port **636**. The **global catalog** uses **3268** and **3269** (with TLS).
- Before a client can search, it **binds**: it authenticates to the directory. There are three kinds: an **anonymous** bind (no credentials), a **simple** bind (a distinguished name and a password), and a **SASL** bind (Kerberos or NTLM through the Windows negotiation).
- A simple bind sends the password as plain text unless the connection is encrypted. Use LDAPS or StartTLS for simple binds.
- **LDAP signing** and **channel binding** protect against tampering and relay attacks. Windows is moving towards requiring them, so old applications that do unsigned binds can break.
- An application needs a **service account** with only the read rights it needs. Do not use a domain admin account for an application bind.

### In practice
- Check that a domain controller answers on the LDAP ports:

```powershell
Test-NetConnection HQ-DC01 -Port 389
Test-NetConnection HQ-DC01 -Port 636
```

- Run the same kind of search an application would run, using the Active Directory module:

```powershell
Get-ADUser -Filter "SamAccountName -eq 'svc-backup'" -Server HQ-DC01 -Properties MemberOf
```

- Use `ldp.exe` (included with the AD tools) to connect, bind and search by hand when an application's LDAP settings do not work.

### Common mistakes
- Configuring an application to use port 389 with a simple bind and no encryption.
- Using a personal or admin account for the application's bind, which then breaks when the password changes.
- Pointing an application at a single domain controller name instead of the domain name, so it fails during maintenance.
- Mixing up the user's login name format (`user@corp.example.com`, `CORP\user`, or a full distinguished name) that an application expects.

### Key terms
- **LDAP**: the protocol for querying and changing the directory.
- **Bind**: authenticating to the directory.
- **LDAPS**: LDAP protected with TLS.
- **Global catalog**: a partial, forest-wide copy of directory data used for searches.
- **LDAP signing**: a check that LDAP messages were not changed in transit.

## Lesson 4: Authentication flows step by step

You now have the parts. A real logon uses them in order, and knowing the order is what lets you tell which part failed.

### Key ideas
- **Interactive logon** to a domain computer: the user types a password; the computer finds a domain controller through DNS; Kerberos exchanges a TGT; the user gets a desktop. Logon type 2 (interactive) or 10 (remote desktop) is recorded in event 4624.
- **Access to a file share**: the client asks the KDC for a `cifs/` service ticket for the server name, then presents it to the server. The server records a **network logon** (type 3) in event 4624 with the user's name.
- **Fallback**: if the name is an IP address or has no SPN, the client uses NTLM. The server then asks a domain controller to validate the response.
- **Service and scheduled task logons** use logon types 5 (service) and 4 (batch). They need the account to hold the right to log on as a service or as a batch job.
- Each step has its own log and its own tool. Work from the **client**, to the **DNS lookup**, to the **domain controller**, to the **server**.

### In practice
Follow one connection to `\\HQ-FS01.corp.example.com\Finance`:

1. On the client, `klist purge`, then open the share.
2. Run `klist` and check for a `cifs/HQ-FS01.corp.example.com` ticket. If it is there, Kerberos worked.
3. If it is missing, check DNS with `Resolve-DnsName HQ-FS01.corp.example.com` and the SPN with `setspn -L HQ-FS01`.
4. On the file server, read the Security log for event 4624 and its **Authentication Package**.
5. On the domain controller, read 4768 and 4769 for the time of the attempt, or 4776 for NTLM.

### Common mistakes
- Starting on the server when the failure happened before the client ever reached it.
- Reading an old log entry because the time zone or the time of the test was not checked.
- Forgetting that a cached ticket can hide a change you just made.

### Key terms
- **Logon type**: the way a user logged on, such as interactive, network or service.
- **Authentication package**: the protocol used for a logon, such as Kerberos or NTLM.
- **Network logon**: a logon to a resource over the network (type 3).

## Lesson 5: Common authentication failures

Most authentication failures come from a short list of causes. The logs name the cause if you read the code, not only the event number.

### Key ideas
- **Clock skew** (more than 5 minutes): Kerberos error `KRB_AP_ERR_SKEW`, code `0x25`. Fix time on the client or server so that it follows the domain hierarchy.
- **Wrong password**: event **4771** with failure code `0x18` on the domain controller, or event **4625** on the server with sub status `0xC000006A`. Often this is a service or scheduled task still using an old saved password.
- **Account state**: locked out (`0xC0000234`) or disabled (`0xC0000072`) as event 4625 sub statuses, or password expired (`0x17` in event 4771). Check the account in AD.
- **Unknown or duplicate SPN**: event 4769 with failure code `0x7` means the service name is not registered. A duplicate SPN makes the ticket unreadable to the service (`KRB_AP_ERR_MODIFIED`). Use `setspn -X` to find them.
- **Broken secure channel**: a member computer with a bad machine password cannot authenticate users. Repair it with `Reset-ComputerMachinePassword` or `Test-ComputerSecureChannel -Repair -Credential <admin>`.
- **DNS**: if the client cannot find a domain controller, nothing else works. Check the client's DNS servers first.

### In practice
Search the Security log on the domain controller for failures of one account:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4771,4625; StartTime=(Get-Date).AddHours(-12)} |
  Where-Object { $_.Message -match 'svc-backup' } |
  Select-Object TimeCreated, Id, Message -First 5
```

Then check the account:

```powershell
Get-ADUser svc-backup -Properties LockedOut, Enabled, PasswordExpired, PasswordLastSet
```

For an overnight job that fails, compare the failure time with the password change time and with the job's saved credentials.

### Common mistakes
- Resetting the password before reading the event, so the evidence is gone.
- Treating every failure as a wrong password.
- Running the search on one domain controller only, when the logon went to another.
- Fixing the SPN on the wrong account, creating a new duplicate.

### Key terms
- **Failure code**: the reason the KDC or server gives for a rejection.
- **Sub status**: a more specific reason in event 4625.
- **Duplicate SPN**: the same service name registered on two accounts.
- **Machine account password**: the secret a computer uses to prove itself to the domain.

## Lesson 6: Kerberos delegation and service principal names

Lesson 1 showed a client getting a service ticket for a **service principal name (SPN)**. This lesson covers two things that go with it: how SPNs are registered and checked, and **delegation**, where a service uses the client's identity to reach a second service. This is the "double hop" problem. A user connects to a web server, and the web server needs to open a file share or database as that user. Without delegation, the second hop fails or runs as the wrong identity.

### Key ideas
- An **SPN** has the form `service/host:port`, such as `HTTP/intranet.contoso.com` or `MSSQLSvc/sql01.contoso.com:1433`. It ties a service name to the one account that runs the service. The client asks the domain controller for a ticket for that SPN, and the ticket is encrypted with that account's key.
- Each SPN must be registered on exactly one account. Computer accounts get host SPNs automatically. A service that runs as a user or **group managed service account (gMSA)** needs its SPN registered by an administrator, or by the service itself if the account has permission.
- The name the client types must match a registered SPN. If users reach a server through a DNS alias (a CNAME), the client usually asks for the SPN of the real host name, so it is worth checking which name the client actually requests in event 4769.
- **Delegation** lets a service act for a user. There are three kinds:
  - **Unconstrained delegation**: the service receives a copy of the user's ticket-granting ticket and can act as that user to any service. This is dangerous. Anyone who controls the server can impersonate every user who connects. Avoid it. Domain controllers have it by design, and nothing else should.
  - **Constrained delegation**: the service may delegate only to a listed set of SPNs. It is set on the front-end service's account.
  - **Resource-based constrained delegation (RBCD)**: the back-end service says which front-end accounts may delegate to it. The setting lives on the back-end account, so its owner controls it, and it works across domains in the same forest and across forests.
- Accounts marked **"Account is sensitive and cannot be delegated"**, and members of the **Protected Users** group, are never delegated. Use this for administrator accounts.

### In practice
List the SPNs on an account and look for duplicates in the forest:

```cmd
setspn -L svc-web
setspn -X
```

Register an SPN on the service account (the account that actually runs the service):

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

Set up RBCD so the front end `WEB01` may delegate to the file server `FS01`:

```powershell
Set-ADComputer FS01 -PrincipalsAllowedToDelegateToAccount (Get-ADComputer WEB01)
Get-ADComputer FS01 -Properties PrincipalsAllowedToDelegateToAccount
```

Then check the result in the Security log on the domain controller: the front end's requests for the back-end service ticket are event 4769 entries.

### Common mistakes
- Registering the SPN on the wrong account, such as the administrator who set it up. The ticket is then encrypted with the wrong key and the service cannot read it.
- Adding an SPN with `-A` and creating a duplicate that breaks authentication for the service.
- Turning on unconstrained delegation because "the double hop does not work" instead of using constrained delegation or RBCD.
- Forgetting that delegation fails for accounts that are marked sensitive or are in Protected Users. That is the intended behaviour, not a fault.
- Changing an SPN or delegation setting and testing straight away. Clients cache tickets, so run `klist purge` on the test client first.

### Key terms
- **SPN**: the name a client uses to ask for a ticket for a service, registered on the service's account.
- **Delegation**: letting a service use a user's identity to reach another service.
- **Double hop**: the case where a user's identity must pass from a client to a service and on to a second service.
- **Constrained delegation**: delegation limited to a listed set of services.
- **RBCD**: constrained delegation controlled by the back-end service's account instead of the front end's.
- **Protected Users**: a security group whose members cannot be delegated and get stricter Kerberos protections.
