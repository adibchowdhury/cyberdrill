# Module 73: Hybrid Identity Design and Authentication

Once Entra Connect is syncing your users, the next question is how those users actually sign in, and how their devices and passwords fit in. The answers decide whether a sign-in survives an office power cut, whether a laptop signs in to the file server without a password prompt, and whether you can switch off a server you have been patching for years. In this module you will choose a sign-in method, add single sign-on, plan passwordless sign-in with Windows Hello for Business, understand the device join types, and decide which side owns each object.

## Lesson 1: Choosing between hash sync, pass-through and federation

Every hybrid organisation must decide where a password is checked when someone signs in to a Microsoft 365 or Entra ID application. There are three choices, and they differ mostly in what they depend on.

### Key ideas
- **Password hash synchronization (PHS).** Entra Connect copies a hash of each user's password hash to Entra ID, and Entra ID checks the sign-in itself. The cleartext password and the original hash never leave your network. It is the simplest option and the one Microsoft generally recommends.
- **Pass-through authentication (PTA).** Entra ID passes the password to **authentication agents** running on your servers, which check it against Active Directory. The password is checked on-premises each time, so on-premises logon hours and account state apply immediately. The agents make **outbound** connections only, so no inbound firewall rule is needed.
- **Federation (AD FS).** Entra ID redirects the user to your own federation farm, which checks the sign-in and issues a token. You run and patch AD FS servers and the web application proxies in front of them, and a farm outage becomes a sign-in outage.
- With PHS, cloud sign-in still works if every domain controller is down. With PTA and federation it does not, so run at least two or three PTA agents, or plan a **PHS backup** alongside either method.
- PHS also lets Microsoft's leaked-credential detection compare hashes against known breaches, which the other two methods cannot do the same way.
- Federation is mainly kept for requirements the others cannot meet, such as a third-party multi-factor product or smartcard-only sign-in where Entra certificate-based authentication is not an option. Check Microsoft's current guidance before choosing it for a new design.
- The sign-in method is set per verified domain, which is either **Managed** (PHS or PTA) or **Federated**.

### In practice
- Check how each domain signs in and whether password hash sync is running:

```powershell
Connect-MgGraph -Scopes "Domain.Read.All"
Get-MgDomain | Select-Object Id, AuthenticationType, IsDefault

# On the Entra Connect server
Import-Module ADSync
Get-ADSyncAADPasswordSyncConfiguration -SourceConnector "corp.example.com"
```

- On each PTA server, confirm the agent service is running:

```powershell
Get-Service AzureADConnectAuthenticationAgentService
```

- Write a one-page decision: which method, what happens when a domain controller is down, and who is on call for the servers that method needs.

### Common mistakes
- Installing a single PTA agent, so patching that server stops cloud sign-in for everyone.
- Choosing federation by default and inheriting a farm, certificates and a DMZ to maintain.
- Forgetting that PHS and PTA are per domain, and leaving a second domain on federation by accident.
- Believing PHS sends passwords to the cloud. It sends a salted hash of the existing hash.

### Key terms
**Password hash synchronization**, **pass-through authentication**, **authentication agent**, **federation**, **Managed domain**.

## Lesson 2: Seamless SSO and Entra Kerberos

A user on a domain-joined PC has already proved who they are to Active Directory. **Seamless single sign-on** lets that proof carry through to cloud apps, so the user is not asked to type the password again.

### Key ideas
- Seamless SSO works with **PHS or PTA**, not with federation, and applies to **domain-joined devices on the corporate network**. Other devices simply fall back to a normal sign-in.
- It uses **Kerberos**. Setup creates a computer account named `AZUREADSSOACC` in each synced forest. Its key lets Entra ID decrypt the Kerberos ticket the browser presents.
- The browser must trust the Entra sign-in URLs in the **Intranet zone**, normally pushed by Group Policy, or it will not offer the ticket.
- The `AZUREADSSOACC` Kerberos decryption key does not rotate itself. Microsoft recommends rolling it over regularly (about every 30 days). Treat the account like any other credential: do not move it out of its OU or delete it.
- **Microsoft Entra Kerberos** goes the other way. Entra ID can issue Kerberos tickets that on-premises resources understand. Hybrid users can then reach an on-premises file share or an Azure Files share without a separate password.
- For this, Entra ID is represented in your domain by a **Microsoft Entra Kerberos server** object, a read-only domain controller object with its own `krbtgt_AzureAD` account. It does not create a real domain controller.
- It is the foundation for **cloud Kerberos trust**, covered in the next lesson.

### In practice
- Check the Seamless SSO account and its password age:

```powershell
Get-ADComputer AZUREADSSOACC -Properties PasswordLastSet |
    Select-Object Name, Enabled, PasswordLastSet
```

- On the Entra Connect server, roll the key over using the Seamless SSO module Microsoft documents (confirm the exact module path and steps in the current docs for your version):

```powershell
Import-Module "$env:ProgramFiles\Microsoft Azure Active Directory Connect\AzureADSSO.psd1"
New-AzureADSSOAuthenticationContext
Update-AzureADSSOForest -OnPremCredentials (Get-Credential)
```

- Check whether the Entra Kerberos server exists (needs the AzureADHybridAuthenticationManagement module):

```powershell
Get-AzureADKerberosServer -Domain "corp.example.com" -UserPrincipalName "admin@example.com"
```

### Common mistakes
- Deploying Seamless SSO without the Intranet zone policy, then reporting that it "does not work".
- Never rolling the `AZUREADSSOACC` key, so an old key stays valid for years.
- Expecting Seamless SSO on a laptop that is not domain joined or is outside the office network.
- Treating the Entra Kerberos server object as a normal domain controller. It is a placeholder for Entra ID.

### Key terms
**Seamless SSO**, **AZUREADSSOACC**, **Kerberos**, **Intranet zone**, **Entra Kerberos server**.

## Lesson 3: Windows Hello for Business with cloud Kerberos trust

Passwords are the weak link: they are reused, phished and guessed. **Windows Hello for Business** replaces the password at the PC with a **key pair** protected by the device and unlocked by a PIN or biometric.

### Key ideas
- At enrolment, Windows creates a key pair, ideally in the **TPM**. The private key never leaves the device. The public key is registered with Entra ID.
- The **PIN is local to the device**. It unlocks the private key and is not sent anywhere, so a stolen PIN is useless without that device.
- Windows Hello is tied to one device. A user with two laptops enrols on both.
- A hybrid user still needs to reach on-premises resources. Hello for Business has three hybrid **trust models**: **cloud Kerberos trust**, **key trust** and **certificate trust**.
- **Cloud Kerberos trust** uses the Entra Kerberos server from lesson 2. Entra ID returns a partial Kerberos ticket and a domain controller completes it. It needs **no certificate infrastructure**, and Microsoft recommends it for hybrid deployments.
- Key trust and certificate trust require domain controller certificates, and certificate trust also needs user certificates. They suit older or special cases.
- Check current requirements (Windows version, domain controller patch level and domain controller functional needs) before rollout.
- Enable it with an Intune or Group Policy setting, and require MFA at enrolment so the first key is registered by a verified person.

### In practice
- Set the policy, in Intune or Group Policy, to enable Windows Hello for Business and **use cloud trust for on-premises authentication**.
- On a user's PC, check the state:

```powershell
dsregcmd /status
```

Read the `NgcSet` line (the Hello key exists) in the User State section, and `CloudTgt` in the SSO State section (a cloud Kerberos ticket was issued).

- Confirm the Entra Kerberos server exists first, using `Get-AzureADKerberosServer` from lesson 2.

### Common mistakes
- Enabling Windows Hello without a TPM plan and getting software-key enrolments you did not intend.
- Deploying certificate trust because an old guide said to, then building a PKI for no benefit.
- Not telling users that the PIN is per device, which triggers help desk calls about "forgotten" PINs.
- Skipping the Entra Kerberos server and wondering why a Hello user is prompted for a password at a file share.

### Key terms
**Windows Hello for Business**, **TPM**, **cloud Kerberos trust**, **key trust**, **certificate trust**, **NGC**.

## Lesson 4: Hybrid joined and Entra joined devices

A device that signs in to cloud apps needs an identity too. How a PC is **joined** decides what policies it receives, how users sign in, and whether it can reach the domain.

### Key ideas
- **Microsoft Entra registered** devices belong to the user, usually personal phones and laptops. Only a work account is added.
- **Microsoft Entra joined** devices belong to the organisation and are joined to the cloud only. Users sign in with their work account, and Intune manages them. This is the usual choice for new devices.
- **Microsoft Entra hybrid joined** devices are joined to **on-premises Active Directory** and also registered in Entra ID. They are managed by Group Policy and can be managed by Intune as well.
- Hybrid join is common when apps or file servers still depend on the domain. It is a transitional state, not a destination.
- Hybrid join needs line of sight to a domain controller to sign in the first time, plus a **service connection point** in Active Directory that tells devices which tenant to register with. The Entra Connect wizard can configure it.
- Each joined device gets a **primary refresh token (PRT)** at sign-in, which provides single sign-on to cloud apps.
- Devices are part of the sync scope. A device in an OU you filtered out will not register as hybrid joined.

### In practice
- On the device, run:

```powershell
dsregcmd /status
```

  In the Device State section, `AzureAdJoined : YES` and `DomainJoined : NO` means Entra joined. Both YES means hybrid joined. In the SSO State section, `AzureAdPrt : YES` means the token was issued.

- To find hybrid joined devices in the tenant:

```powershell
Get-MgDevice -All -Filter "trustType eq 'ServerAd'" |
    Select-Object DisplayName, OperatingSystem, ApproximateLastSignInDateTime
```

  Trust type `AzureAd` is Entra joined, `Workplace` is registered.

### Common mistakes
- Choosing hybrid join for brand-new devices when nothing on the network needs the domain.
- Leaving stale device objects in Entra ID long after the PC was retired.
- Filtering out the OU that holds the computers, then asking why devices stay "pending".
- Giving personal devices full join when registration is all that is needed.

### Key terms
**Entra registered**, **Entra joined**, **Entra hybrid joined**, **primary refresh token**, **service connection point**, **dsregcmd**.

## Lesson 5: Source of authority and group writeback

For every object in a hybrid setup, exactly one system must be the **source of authority**. That is the place you edit it, and the other side receives a copy. Two systems that both think they own an object produce conflicts, reverts and security gaps.

### Key ideas
- A user synced from Active Directory is owned **on-premises**. Edit its name, department and group memberships there. Changing most of these in Entra ID is blocked, and the next sync would overwrite them.
- A user created in Entra ID is **cloud-only**, owned in the cloud, and the sync tool never touches it.
- Each synced object is matched by its **sourceAnchor**, the immutable ID (ideally the `ms-DS-ConsistencyGuid` attribute). Changing it breaks the link between the two copies.
- Some attributes have a different owner. If you run Exchange hybrid, certain mail attributes are still managed on-premises. Know which attributes belong to which side before you edit.
- **Group writeback** goes the other way: a **cloud-created** security group is created in Active Directory as a group object, so on-premises resources can use it in an ACL. Cloud membership is the master.
- Modern group writeback uses the version Microsoft calls **v2**, or Cloud Sync group provisioning. Older writeback for Microsoft 365 groups has been retired. Check which is current for your sync tool before designing around it.
- Writeback groups are usually written to a dedicated OU and are **not** managed by hand on-premises.
- Plan the long-term direction: as workloads move to the cloud, fewer objects need an on-premises owner, and the goal is often to shrink what AD must own.

### In practice
- See whether a user is synced and how it is matched:

```powershell
Get-MgUser -UserId "jlee@example.com" `
    -Property DisplayName, OnPremisesSyncEnabled, OnPremisesImmutableId |
    Select-Object DisplayName, OnPremisesSyncEnabled, OnPremisesImmutableId
```

  `OnPremisesSyncEnabled` set to `True` means the object is owned on-premises.

- Check the sourceAnchor on-premises:

```powershell
Get-ADUser jlee -Properties 'ms-DS-ConsistencyGuid' |
    Select-Object Name, 'ms-DS-ConsistencyGuid'
```

- Write down, per object type (users, groups, devices), who owns it, and where an admin should make changes.

### Common mistakes
- Editing a synced user in the cloud and having the change quietly reverted.
- Changing a user's sourceAnchor to "fix" a duplicate, and creating a second account.
- Managing a written-back group by hand in Active Directory and expecting it to stick.
- Never deciding who owns an object type, so two teams edit it from two consoles.

### Key terms
**Source of authority**, **sourceAnchor**, **ms-DS-ConsistencyGuid**, **cloud-only identity**, **group writeback**.
