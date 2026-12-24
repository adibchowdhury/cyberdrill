# Module 62: AD CS Security

Active Directory Certificate Services (AD CS) issues the certificates that prove who a user, computer or service is. If the Certificate Authority (CA) can be tricked into issuing a certificate for the wrong person, that certificate can be used to sign in as them, often for a year or more, and it keeps working after a password reset. This module is written from the defender's side: it explains how AD CS weaknesses arise at a conceptual level, how to find them in your own environment, how to detect abuse in logs, and how to fix them. Only assess systems you own or are authorised to test.

## Lesson 1: Misconfigured certificate templates

Suppose your company runs its own internal certificate authority. A user wants a certificate so their laptop can join the Wi-Fi network without a password. They open a request form, pick a type of certificate, and a few seconds later the CA hands one back. What stops that user from picking a certificate that says they are the domain administrator? The answer is the **certificate template**, the set of rules the CA applies to each type of certificate. In this lesson you will learn what a template controls, how a generous template turns into a way to impersonate anyone, and how to review your own templates and fix the dangerous ones.

### What a template controls

A **certificate** is a small signed file that links a name to a key. When the CA signs it, everyone who trusts the CA agrees that the holder of the matching private key really is the named person or computer. Windows can use such a certificate in place of a password to sign in, which is why a wrongly issued one is so serious.

A template is the rulebook for one kind of certificate. It decides who is allowed to request it (the **enrollment** permissions), what the certificate may be used for, how the name inside it is chosen, and whether a human must approve the request first. The CA publishes a list of templates, and users see only the ones they have the right to enrol in. Most AD CS weaknesses are not bugs in Windows. They are templates that were set up too generously, usually to make something work quickly.

Security researchers gave the common weaknesses numbers, written **ESC1** to **ESC16** (short for "escalation"). You will see these labels in assessment reports. Treat them as names for patterns rather than a list to memorise: each one describes a combination of settings that lets an ordinary account end up with a certificate more powerful than it should have.

### The dangerous combination

Take a template that has four properties at once. First, a broad group such as Domain Users is allowed to enrol. Second, the template lets the requester choose the name that goes into the certificate. This is the setting **Supply in the request**, stored as the flag `ENROLLEE_SUPPLIES_SUBJECT`. Third, the certificate can be used to authenticate a client, meaning to sign in. Fourth, no manager approval or authorised signature is required. This pattern is ESC1.

Walk through what that allows. An ordinary user requests a certificate from that template and, because the template lets them choose the name, writes the name of a domain administrator. The CA checks only that the user is allowed to use the template, not that the name is theirs, and signs it. The user now holds a certificate that Active Directory will accept as proof they are the administrator. Any single one of those properties is usually harmless. A template for web servers legitimately lets the requester supply a name. A template that everyone can enrol in is normal for something like a user certificate where the name is filled in from Active Directory. The danger is in the combination.

### What a certificate may be used for

A certificate carries a list of permitted uses called **Extended Key Usage** (EKU). The EKUs that can be used to sign in include Client Authentication, Smart Card Logon and PKINIT Client Authentication. A template with the EKU **Any Purpose**, or with no EKU at all, can be used for sign-in too, which is broader than its owner usually intends. When you review a template, read the EKU list as "what can someone do with this?" and not just "what did we build it for?".

### Who can change the template

Enrollment rights are only half the picture. The template is itself an object in Active Directory with its own permissions. If a low-privileged group has write permission on the template object, it can edit a harmless template into a dangerous one and then enrol in it. Enrollment rights and write rights are set separately, so check both.

A related feature is the **enrollment agent**: a certificate that lets its holder request certificates on behalf of other users, which is useful for a help desk that issues smart cards. If that right is handed out too widely, it has the same effect as a bad subject setting, because the agent can request a certificate naming anyone.

### Old templates and the fixes

Templates outlive their projects. One published years ago for a retired system is often still available and still open to Domain Users. The fixes are mostly simple. Remove enrol rights from broad groups. Turn off Supply in the request unless the template serves a controlled purpose. Require **manager approval** for sensitive templates, so a certificate manager must approve each request. And unpublish templates nothing uses.

Make these changes one template at a time and ask the owner of each template what depends on it. A template used by a printer fleet or a VPN may look unused in a quick review but break something the day you remove it. The safe order is to tighten who can enrol first, watch for complaints, and delete only after a quiet period.

### In practice

Start by listing the templates the CA currently issues. Run this on the CA:

```cmd
certutil -catemplates
```

Then list every template stored in Active Directory with its name-handling setting and its EKUs. The script builds the path to the container that holds templates and asks for two attributes:

```powershell
$cfg = "CN=Certificate Templates,CN=Public Key Services,CN=Services," + (Get-ADRootDSE).configurationNamingContext
Get-ADObject -SearchBase $cfg -Filter 'objectClass -eq "pKICertificateTemplate"' -Properties 'msPKI-Certificate-Name-Flag', pKIExtendedKeyUsage |
    Select-Object Name, 'msPKI-Certificate-Name-Flag', pKIExtendedKeyUsage
```

A `msPKI-Certificate-Name-Flag` value with the lowest bit set (`1`) means the requester supplies the subject. Review each template that has it. In the **Certificate Templates** console (`certtmpl.msc`), open a template, then check **Subject Name**, **Security** (who has Enroll, Autoenroll or Write) and **Issuance Requirements**.

To remove a template you no longer need from the CA, open `certsrv.msc`, expand the CA, select **Certificate Templates**, and delete the template from the list. Record the result of the review in a table: template, who can enrol, supplies subject, EKUs, approval required, action taken.

### Common mistakes

- Duplicating a built-in template and ticking "Supply in the request" to make it easier, without limiting who can enrol.
- Checking enrollment rights but not write permissions on the template object.
- Leaving "Domain Users" or "Authenticated Users" with Enroll on a template that allows client authentication.
- Assuming that only published templates matter. A template that is not published can usually still be published by anyone who has the right on the CA.
- Never reviewing templates after the project that needed them has ended.

### Key ideas

- A template decides who can request a certificate, what it is for, how its name is chosen and whether approval is needed.
- Enrolment rights, a requester-supplied name, a sign-in EKU and no approval together let a user impersonate anyone.
- Write permission on a template is as dangerous as a bad setting inside it.
- Review templates regularly and unpublish what nothing uses.

### Key terms

- **Certificate template**: the rules for a type of certificate, including who can request it and what it can be used for.
- **ESC1 to ESC16**: shorthand labels for known AD CS misconfiguration patterns.
- **EKU (Extended Key Usage)**: the field that says what a certificate may be used for.
- **Manager approval**: a setting that holds a request until a certificate manager approves it.

## Lesson 2: Web enrollment and NTLM relay

The CA can also offer a web page where users request certificates in a browser. That convenience creates a second route to the CA, and the route has a weakness that has nothing to do with templates: the way the page accepts passwords. This lesson explains how Windows proves identity to such a page, what a relay attack is, why a certificate request is a valuable thing to relay, and how to close the gap. It describes the attack so you can recognise and stop it, not to carry one out.

### The web pages and how they sign you in

The role **Certification Authority Web Enrollment** installs a site at `/certsrv/` where users submit requests. A related role, **Certificate Enrollment Web Service**, does the same job for computers that are not joined to the domain. Both run on **IIS**, the Windows web server. To know who is asking, they use Windows authentication, and by default that includes **NTLM**, an older challenge-and-response way of proving identity. In NTLM the client does not send its password. The server sends a random challenge, the client answers it using a value derived from the password, and the server checks the answer.

### What a relay attack is

NTLM has a weakness: the answer proves that the client knows the secret, but does not say which service the client meant to talk to. So an attacker who sits in the middle can take the challenge from the real service, hand it to the victim, and pass the victim's answer straight on. The service sees a valid answer and believes it is talking to the victim. This is an **NTLM relay**. The attacker never learns the password. They simply borrow the proof for a moment.

To get a victim to authenticate to them in the first place, the attacker uses **coercion**: a request that makes a Windows server connect out to a machine of the attacker's choosing. The technique called PetitPotam, which became public in 2021, does this against a domain controller. The domain controller's computer account then authenticates to the attacker, who relays it to the CA's web page and asks for a certificate. The CA issues one in the name of the domain controller, because that is who appears to be asking. A certificate for a domain controller account can be used to authenticate as it, which is close to full control of the domain.

### How to close it

Microsoft's guidance for this (support article KB5005413) names the vulnerable services and the fix. Think of the defences in order of strength.

The strongest is to remove the web enrollment role altogether if nobody needs it. Most modern networks enrol computers automatically through Group Policy and do not need the web page. If you must keep it, require **HTTPS** and turn on **Extended Protection for Authentication** (EPA). EPA ties the authentication to the encrypted channel it happened on. A relayed answer arrives over a different channel, so the service rejects it. EPA only works over HTTPS, which is why the two go together. Turn off plain HTTP bindings so nothing can skip the protection. Microsoft says to set EPA to **Required**, apply it to both the web enrollment site and the enrollment web service, and restart IIS afterwards.

Beyond the CA itself, reduce NTLM across the domain, because relaying works against other services as well. Microsoft lists restricting NTLM on domain controllers and incoming NTLM on the CA, and setting the IIS authentication provider to Negotiate:Kerberos so Kerberos is used instead. Enable SMB signing and LDAP signing with channel binding as well, so other relay targets are closed. Finally, do not run the CA role on a domain controller, so one issued certificate does not hand over everything.

### What to watch for

Detection is partly about odd requests. A certificate request made by a computer account, but coming from an IP address that is not that computer, is suspicious. The CA logs the request and IIS logs the client address, so you can compare them. A patch alone is not enough: the technique is a class of attack, and the configuration above is what closes it.

Keep this check cheap enough to run routinely: export the CA's issued requests for the last day, list those made by computer accounts, and compare each with the machine's known address. A domain controller account should almost never request a certificate from the web page, because domain controllers enrol automatically, so any such request is worth a closer look.

### In practice

Find out whether web enrollment is installed on the CA:

```powershell
Get-WindowsFeature ADCS-Web-Enrollment, ADCS-Enroll-Web-Svc, ADCS-Enroll-Web-Pol | Select-Object Name, InstallState
```

Remove the role if it is not needed. The first command removes its configuration and the second removes the feature:

```powershell
Uninstall-AdcsWebEnrollment
Uninstall-WindowsFeature ADCS-Web-Enrollment
```

If you keep it, check the IIS bindings and confirm only HTTPS is bound:

```powershell
Import-Module WebAdministration
Get-WebBinding -Name 'Default Web Site' | Select-Object protocol, bindingInformation
```

In **IIS Manager**, select the `CertSrv` application, open **Authentication**, select **Windows Authentication**, then **Advanced Settings**, and set **Extended Protection** to **Required**. Test first, because older clients may not support it. Then restart IIS with `iisreset /restart`. Finally, look in the IIS log (`C:\inetpub\logs\LogFiles`) for requests to `/certsrv/` from addresses that are not your normal enrollment clients, and check whether the CA role shares a server with another role.

### Common mistakes

- Leaving web enrollment installed "just in case" after a migration to auto-enrollment.
- Enabling HTTPS but not EPA, or turning on EPA while still accepting plain HTTP.
- Installing the CA on a domain controller to save a server.
- Thinking a firewall at the edge covers this. The relay happens inside the network.
- Applying one patch and considering the whole class of relay attacks closed.

### Key ideas

- Web enrollment pages accept NTLM, and NTLM proof can be forwarded to a service the victim never meant to use.
- A relayed certificate request for a domain controller account can lead to control of the domain.
- Remove web enrollment if you can. Otherwise require HTTPS and EPA set to Required.
- Reduce NTLM, enable signing, and keep the CA off domain controllers.

### Key terms

- **NTLM relay**: forwarding a victim's NTLM authentication to another service so the attacker acts as the victim.
- **Coercion**: forcing a server to authenticate to a machine of the attacker's choosing.
- **EPA (Extended Protection for Authentication)**: a setting that binds authentication to the secure channel, so it cannot be replayed elsewhere.
- **Web enrollment**: the AD CS web pages where users request certificates.

## Lesson 3: Auditing templates with security tools

A mid-sized company can have dozens of templates, each with its own permissions, and a CA with settings of its own. Reviewing them one dialog box at a time is slow and easy to get wrong. Free tools can read the whole configuration and flag known weak patterns in minutes. This lesson shows which tools exist, how to read what they report, how to decide what to fix first, and how to prove the fix worked.

### What the tools do

The tools fall into two groups. Defensive ones scan your AD CS and report. **Locksmith** (a PowerShell module from Trimarc) and **PSPKIAudit** do this, while **Purple Knight** and **PingCastle** include AD CS checks in a wider Active Directory assessment. The second group is offensive tools such as Certify and Certipy. They find the same weaknesses, and defenders read their output to see what an attacker would see. Use only tools your organisation has approved, and only on systems you are authorised to assess. Remember too that a script from the internet, run on a workstation that holds administrator credentials, is a risk itself, so read what a module does before you install it.

The tools report by ESC number, such as ESC1 for the template pattern from Lesson 1. Use the label as a pointer to a pattern. Then check the real template or CA setting to confirm it, and write the finding in your own words with the facts you checked.

A worked example shows the difference. A scan reports ESC1 on a template named `Contoso-Web-Custom`. You open it and find that Domain Users can enrol, the requester supplies the name, and the EKU list includes Client Authentication, so the finding is real. You also find that the template has not been published to any CA, so nobody can request it today. The finding is still worth fixing, because someone could publish it tomorrow, but it moves down the list below a template that is live. Writing down both facts, what is wrong and whether it can be reached now, is what turns a tool's output into a decision.

### Reading the results

Not every finding is equal, so order them by exposure. Ask three questions. Who can enrol or exploit it? What can the resulting certificate be used for? Can it be used to sign in? A finding that any authenticated user can use comes before one that needs an existing administrator. Tools also produce false positives. A template may be flagged, but protected by manager approval or by an authorised-signature requirement, and one that is not published to any CA cannot be requested at all. Confirm before you change anything.

### Settings on the CA itself

Templates are only part of the review. The CA has its own settings, and one is worth knowing by name. The flag `EDITF_ATTRIBUTESUBJECTALTNAME2`, called ESC6, lets a requester add any alternative name to any request, whatever the template says. It should be off, and checking it takes one command.

Permissions on the CA and on the directory containers that hold PKI settings are also part of the review. The **Public Key Services** container and the **NTAuthCertificates** object control which CAs the domain trusts to issue certificates used for sign-in. Anyone who can write to them can influence that trust, so the list of those who can should be short and recognisable.

In practice that list is normally Enterprise Admins and the CA computers themselves. If you find a helpdesk group or a service account with write access, ask why before you remove it, then record the answer. Unexpected access is often left over from an old migration, and removing it closes a route nobody was using.

### Scan, fix, scan again

Run the scan, fix the highest-exposure items, then run it again and keep both outputs. A clean second scan is your evidence the fix worked. Repeat regularly, for example monthly, and after any new template or CA change, because new templates are how risk usually comes back. A clean scan is not proof that AD CS is safe, since tools only cover patterns they already know about, so keep the manual review from Lesson 1 as well.

Record who ran the scan and which version of the tool, because results change as tools learn new patterns. A scan that was clean last year may report new findings with a newer version, and that is an improvement in the tool, not a new fault in your environment.

### In practice

Run a read-only scan with Locksmith. Install it from the PowerShell Gallery, read the module first, and run it from an admin workstation:

```powershell
Install-Module -Name Locksmith -Scope CurrentUser
Invoke-Locksmith -Mode 0
```

Mode 0 reports issues in a table. Other modes can suggest or apply fixes, so read the documentation before using them in production.

Check the CA setting behind ESC6 directly on the CA. `certutil` reads CA settings from the registry:

```cmd
certutil -getreg policy\EditFlags
```

If the output includes `EDITF_ATTRIBUTESUBJECTALTNAME2`, turn it off and restart the CA service so the change takes effect:

```cmd
certutil -setreg policy\EditFlags -EDITF_ATTRIBUTESUBJECTALTNAME2
net stop certsvc && net start certsvc
```

List the CAs trusted for sign-in. Every certificate listed should be a CA you recognise, so investigate any you do not:

```cmd
certutil -viewstore -enterprise NTAuth
```

Build a findings table: ESC label, template or setting, how many users could exploit it, fix, owner, date fixed. Fix in this order: anything exploitable by all authenticated users, then findings needing group membership, then hygiene items.

### Common mistakes

- Running a tool with fix mode on production without understanding what it will change.
- Fixing only the tool's finding, such as clearing a flag, without asking why the template was built that way.
- Treating a clean scan as proof that AD CS is safe. Tools cover known patterns only.
- Installing scripts from the internet without reading them, on a machine that holds administrator credentials.
- Forgetting the CA's own settings and the AD containers, and checking only templates.

### Key ideas

- Defensive tools such as Locksmith, PSPKIAudit, Purple Knight and PingCastle scan AD CS for known patterns.
- Order findings by who can exploit them and whether the result can sign in.
- Review CA settings such as ESC6 and the NTAuth store, not just templates.
- Scan again after each fix and keep both reports.

### Key terms

- **Locksmith / PSPKIAudit**: PowerShell tools that audit AD CS for known misconfigurations.
- **ESC6**: the pattern where the CA allows requesters to specify an alternative subject name in any request.
- **NTAuthCertificates**: the Active Directory object that lists the CAs trusted to issue certificates for sign-in.
- **Triage**: ordering findings by how easily and widely they can be abused.

## Lesson 4: CA hardening and the offline root

Everything in this module depends on one fact: whoever controls the CA can issue a certificate for any identity in the forest. A compromised CA does not just leak data. It lets an attacker mint proof of identity at will, and every certificate it ever issued stays suspect. That is why the CA, and above all the root CA, is treated as a Tier 0 asset, in the same class as domain controllers. This lesson covers how to arrange CAs so a compromise is survivable, how to protect their keys, and how to record what they do.

### Why there are two tiers

A well-built hierarchy has two kinds of CA. The **root CA** is the anchor of trust: every computer in the company is told to trust it, and it signs the certificates of the CAs beneath it. The **issuing CA** is the online server that hands out day-to-day certificates to users and computers. Keeping them separate is the central idea. If the issuing CA is compromised, you revoke its certificate and build a new one, and the root stays trusted. If the root were compromised, every certificate would have to be replaced everywhere.

So the root is kept **offline**. It is powered off or unplugged, not joined to the domain, and has no network connection. You start it only twice in a typical year: to sign a new issuing CA certificate and to publish a fresh **CRL**, the certificate revocation list. A CRL is a signed list of certificates that are no longer trusted, and clients check it. Because the root is offline for months, its CRL must be valid for a long time, often six to twelve months, and you must publish a new one before the old one expires. An expired CRL makes every certificate chain fail validation, which looks like an outage.

### Protecting the private keys

A CA's power lives in its private key. Anyone who copies the key can impersonate the CA from anywhere, so protect it. A **hardware security module** (HSM) is a device that holds keys and performs the signing inside itself without ever letting the key out. If you cannot use one, at least use a TPM-backed or non-exportable key. Use a strong key length and hash, such as RSA 2048 bits or larger with SHA-256 or stronger. Back up the CA keys and the CA database, and store the backup as securely as the CA, since a copy of the key is as dangerous as the key.

### Who may administer the CA

AD CS defines separate roles: **CA Administrator** manages the CA, **Certificate Manager** approves and revokes certificates, and **Auditor** reads the logs. Give them to different people where you can, so no single person can both change settings and cover their tracks. Keep the local Administrators group small, since Enterprise Admins, Domain Admins and local administrators on the CA can all control it. Only Tier 0 administrators should sign in to the issuing CA. Do not run web, file or print roles on it, and keep it patched.

### What to log

You can only investigate what you recorded. Turn on the CA's own **audit filter** and the matching Windows audit subcategory **Certification Services**. The useful events include **4886** (a certificate request was received), **4887** (a certificate was issued), **4888** (a request was denied), and **4899** and **4900** for changes to a template. Send them to your central log collection, as the earlier logging modules describe.

Also publish revocation information, meaning the CRL distribution points and an OCSP responder, at addresses clients can actually reach, and monitor that the CRL is not about to expire.

### Planning for compromise

Write down what you would do if the issuing CA were compromised: how to revoke it, publish a new CRL and rebuild. Then test the restore procedure on a spare server. A plan that has never been run tends to fail the first time it is needed.

Include the decisions that are hard to make in the middle of an incident. Who may declare a CA compromised? Which certificates must be reissued first, such as those on domain controllers and VPN gateways? How will you tell every client to stop trusting the old issuing CA? Writing the answers down in advance lets the team act in an hour instead of arguing for a day.

### In practice

Check which roles hold permissions on the CA in `certsrv.msc`: right-click the CA, **Properties**, **Security** tab. Look for broad groups. Then turn on full CA auditing and the matching OS audit subcategory. The value `127` switches on all seven audit categories the CA offers:

```cmd
certutil -setreg CA\AuditFilter 127
auditpol /set /subcategory:"Certification Services" /success:enable /failure:enable
net stop certsvc && net start certsvc
```

Back up the CA database and private key to a protected location. The password protects the key in the backup:

```powershell
Backup-CARoleService -Path 'D:\CABackup' -Password (Read-Host -AsSecureString 'Backup password')
```

Check when the current CRL expires. The first command fetches the CRL from its published address and the second displays a local copy. The address and file name here are examples, so use your own CRL distribution point:

```cmd
certutil -URL http://pki.contoso.example/CertEnroll/ContosoRoot.crl
certutil -dump C:\Windows\System32\CertSrv\CertEnroll\ContosoRoot.crl
```

Write the root CA's start-up procedure: who may power it on, where the keys and passwords are kept, what is signed or published, and how it is shut down and logged again.

### Common mistakes

- Keeping the root CA online and domain-joined because it is easier to manage.
- Letting the CRL expire on an offline root, so every certificate chain fails to validate.
- Using one CA for everything, with an exportable key, and no backup.
- Letting large groups (all IT staff) hold CA Administrator rights.
- Turning on auditing at the OS level but forgetting the CA's own `AuditFilter`, so no certificate events are written.

### Key ideas

- The root CA is offline and signs only issuing CAs and its own CRL. The issuing CA does the daily work.
- Protect keys in an HSM or non-exportable form, and back them up securely.
- Separate CA roles, keep the administrators few, and treat the CA as Tier 0.
- Audit certificate events centrally, keep the CRL valid, and rehearse recovery.

### Key terms

- **Offline root CA**: a root CA kept powered off and disconnected, used only to sign subordinate CAs and CRLs.
- **Issuing CA**: the online CA that issues certificates to users, computers and services.
- **HSM (hardware security module)**: a device that stores keys and performs cryptographic operations without exposing the key.
- **CRL (certificate revocation list)**: a signed list of certificates that are no longer trusted.

## Lesson 5: Certificate-based authentication and strong mapping

A certificate can replace a password at sign-in. Smart cards, Windows Hello for Business and some Wi-Fi and VPN setups all work this way. When someone presents a certificate, the domain controller has to answer one question: which Active Directory account does this certificate belong to? For years the answer was based on a name inside the certificate, and a name can be copied. In this lesson you will learn how that link works, why it was tightened in 2022, how to find certificates that would fail, and what the setting looks like now.

### How a certificate becomes a sign-in

When a user signs in with a certificate through Kerberos, using the extension called **PKINIT**, the domain controller checks that a trusted CA issued the certificate and then **maps** it to an account. The older mapping method reads the **user principal name** (UPN, the `jsmith@contoso.example` form) or the DNS name from the certificate's subject alternative name and looks for an account with that name. The weakness is plain: if someone can get a certificate carrying a name that matches another account, the domain controller maps it to that account. Lesson 1's templates were one way to obtain such a certificate. In 2022 researchers showed that a machine account's name could be manipulated to the same end, a flaw tracked as CVE-2022-26923.

### Strong mapping

**Strong mapping** links a certificate to an account in a way a chosen name cannot fake. Two forms exist. The first is the **SID extension**: a field the CA embeds in the certificate holding the account's **security identifier**, the unique number Windows uses internally for the account. Its object identifier is `1.3.6.1.4.1.311.25.2`. Since May 2022, enterprise CAs add it by default. The domain controller compares the SID in the certificate with the SID of the account it was about to choose, and refuses a mismatch.

The second form is an **explicit mapping**: you write the link into the account's `altSecurityIdentities` attribute yourself. Strong formats include issuer plus serial number, the Subject Key Identifier, and the SHA-1 hash of the public key. Weak formats, such as a subject name or an issuer and subject pair, can be reproduced and are not accepted as strong. For the issuer and serial format, Microsoft notes the serial number must be entered with its bytes reversed, a detail that catches administrators out.

### How the rollout worked and where it stands

Microsoft introduced the change in update KB5014754, installed from 10 May 2022, in stages controlled by the registry value `StrongCertificateBindingEnforcement` on domain controllers. Value `0` turned the check off. Value `1`, **compatibility mode**, allowed a weak mapping only when the account already existed before the certificate was issued, and logged a warning. Value `2`, **full enforcement**, rejected any certificate that had neither a strong mapping nor a matching SID extension. Microsoft's published timeline then removed the off setting in April 2023, made domain controllers without the key default to full enforcement from February 2025, and said the option to return to compatibility mode ends with the September 2025 updates, after which the registry value is no longer supported. Read the current page on Microsoft Learn before you rely on any of this, because the dates have moved before. If your domain controllers are fully updated, you should assume full enforcement applies, which makes finding the certificates that break more urgent than finding the setting.

### Certificates that fail

Certificates issued before the update have no SID extension. So do certificates from templates where the security extension was turned off, which is the `CT_FLAG_NO_SECURITY_EXTENSION` bit in the template's `msPKI-Enrollment-Flag` value. Those fail under full enforcement unless you reissue them from a template that includes the SID, or add an explicit strong mapping. The domain controller tells you which ones: the System log, source Kdcsvc, records event **39** when no strong mapping or usable SID was found, **40** when the certificate predates the account, so it was rejected (Microsoft says this event is logged only in compatibility mode), and **41** when the SID in the certificate does not match the account, which suggests it was issued to someone else. Treat a 41 as a possible security event, not only a compatibility problem.

Work through them in a fixed order. Group the events by certificate subject and issuing CA, because one old template usually accounts for most of them. Fix that template first, reissue its certificates, and the counts fall quickly. Then deal with the one-off cases, such as a device whose certificate was issued by hand years ago.

### In practice

Check the setting on a domain controller. A missing value means the operating system default applies, and on current updates that is full enforcement:

```powershell
Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Services\Kdc' -Name StrongCertificateBindingEnforcement -ErrorAction SilentlyContinue
```

Look for strong-mapping events in the System log of each domain controller:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'System'; ProviderName = 'Kdcsvc'; Id = 39, 40, 41 } -MaxEvents 50 -ErrorAction SilentlyContinue |
    Select-Object TimeCreated, Id, Message
```

Read a user's explicit mappings:

```powershell
Get-ADUser jsmith -Properties altSecurityIdentities | Select-Object Name, altSecurityIdentities
```

To find templates that omit the SID extension, reuse the template listing from Lesson 1 with `msPKI-Enrollment-Flag` added to the properties, and check for the `0x80000` bit. Then plan the work: list the certificates that would fail, reissue them from templates that include the SID, remove stale `altSecurityIdentities` entries, and monitor the Kdcsvc events for failures afterwards.

### Common mistakes

- Enforcing without first checking the Kdcsvc events, and locking out smart card or Wi-Fi users.
- Relying on UPN-only mapping because "it has always worked".
- Reissuing certificates but leaving old ones valid. Revoke or let the old ones expire, and remove stale `altSecurityIdentities` entries.
- Forgetting non-Windows devices (network equipment, VPN) that use certificates and need the same attention.
- Assuming that disabling the security extension on a template is harmless.

### Key ideas

- A domain controller maps a sign-in certificate to an account, and name-based mapping can be spoofed.
- Strong mapping uses the SID extension or an explicit strong `altSecurityIdentities` entry.
- On updated domain controllers full enforcement applies, so certificates without a strong mapping are rejected.
- Kdcsvc events 39, 40 and 41 show which certificates fail and why.

### Key terms

- **PKINIT**: the Kerberos extension that allows a certificate to be used instead of a password for sign-in.
- **Strong mapping**: a certificate-to-account link that cannot be forged by choosing a matching name.
- **SID extension**: a certificate field that carries the account's security identifier.
- **altSecurityIdentities**: the Active Directory attribute that holds explicit certificate mappings for an account.
