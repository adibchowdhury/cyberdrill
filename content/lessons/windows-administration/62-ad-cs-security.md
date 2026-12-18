# Module 62: AD CS Security

Active Directory Certificate Services (AD CS) issues the certificates that prove who a user, computer or service is. If the Certificate Authority (CA) can be tricked into issuing a certificate for the wrong person, that certificate can be used to sign in as them, often for a year or more, and it keeps working after a password reset. This module is written from the defender's side: it explains how AD CS weaknesses arise at a conceptual level, how to find them in your own environment, how to detect abuse in logs, and how to fix them. Only assess systems you own or are authorised to test.

## Lesson 1: Misconfigured certificate templates

A **certificate template** is a set of rules for one type of certificate: who may request it, what the certificate may be used for, and who decides the name on it. Most AD CS problems start with a template that is too generous. Researchers named the common patterns **ESC1 to ESC16** (Escalation), and you will see those labels in security reports.

### Key ideas
- A template is dangerous when several conditions combine. The most serious pattern (ESC1) has all of these on one template: low-privileged users can **enroll**, the **requester supplies the subject name** (the "Supply in the request" setting, flag `ENROLLEE_SUPPLIES_SUBJECT`), the certificate can be used for **client authentication**, and no **manager approval** or authorised signature is required.
- With those conditions, an ordinary user can ask for a certificate naming a Domain Admin and then use it to authenticate as that admin. Any one condition alone is usually harmless. The danger is the combination.
- **Extended Key Usage (EKU)** says what a certificate may be used for. Client Authentication, Smart Card Logon, PKINIT Client Authentication and **Any Purpose** (or no EKU at all) can all be used to sign in. A template with Any Purpose or no EKU is broader than its owner usually intends.
- **Permissions on the template itself** matter too. If a low-privileged group can change a template (write permission on the template object), it can be edited into a dangerous one. Enrollment rights and write rights are set separately.
- Certificate **Agent** templates allow one user to request certificates on behalf of another. Overly broad enrollment agent rights have the same effect as a bad subject setting.
- **Old templates linger.** Templates published years ago for a retired project are often still published and still open to "Domain Users".
- The defence is mostly simple: remove enroll rights from broad groups, turn off "Supply in the request" unless the template is for a controlled purpose, require **manager approval** for sensitive templates, and unpublish templates that nothing uses.

### In practice
- List the templates the CA currently issues (run on the CA):

```cmd
certutil -catemplates
```

- List the templates published in Active Directory and their name-handling flag:

```powershell
$cfg = "CN=Certificate Templates,CN=Public Key Services,CN=Services," + (Get-ADRootDSE).configurationNamingContext
Get-ADObject -SearchBase $cfg -Filter 'objectClass -eq "pKICertificateTemplate"' -Properties 'msPKI-Certificate-Name-Flag', pKIExtendedKeyUsage |
    Select-Object Name, 'msPKI-Certificate-Name-Flag', pKIExtendedKeyUsage
```

A `msPKI-Certificate-Name-Flag` value with the lowest bit set (`1`) means the requester supplies the subject. Review each template that has it.

- In the **Certificate Templates** console (`certtmpl.msc`), open a template, then check **Subject Name**, **Security** (who has Enroll, Autoenroll or Write) and **Issuance Requirements**.
- Remove a template you no longer need from the CA: open `certsrv.msc`, expand the CA, select **Certificate Templates**, then delete the template from the list.
- Record the result of the review in a table: template, who can enroll, supplies subject, EKUs, approval required, action taken.

### Common mistakes
- Duplicating a built-in template and ticking "Supply in the request" to make it easier, without limiting who can enroll.
- Checking enrollment rights but not write permissions on the template object.
- Leaving "Domain Users" or "Authenticated Users" with Enroll on a template that allows client authentication.
- Assuming that only published templates matter. A template that is not published can usually still be published by anyone who has the right on the CA.
- Never reviewing templates after the project that needed them has ended.

### Key terms
- **Certificate template**: the rules for a type of certificate, including who can request it and what it can be used for.
- **ESC1 to ESC16**: shorthand labels for known AD CS misconfiguration patterns.
- **EKU (Extended Key Usage)**: the field that says what a certificate may be used for.
- **Manager approval**: a setting that holds a request until a certificate manager approves it.

## Lesson 2: Web enrollment and NTLM relay

AD CS can offer a web page, **Certificate Authority Web Enrollment**, and related services, where users request certificates over HTTP. These endpoints often accept **NTLM** authentication, which makes them a target for **relay attacks**: an attacker who can coerce a server to authenticate to the attacker's machine forwards that authentication to the CA's web page and gets a certificate for the server's account.

### Key ideas
- **NTLM relay** means an attacker sits between a victim and a service, and passes the victim's authentication to the service as if it were their own. The service never sees the attacker's identity.
- Relay becomes powerful when it targets a **computer account** that is highly privileged, such as a domain controller. A certificate issued for a domain controller account can be used to authenticate as it.
- The web enrollment pages (`/certsrv/`) and the Certificate Enrollment Web Service accept NTLM by default and, if only HTTP is set up, offer nothing to bind the authentication to the connection.
- **Extended Protection for Authentication (EPA)** ties the authentication to the TLS channel, so relayed authentication fails. This needs **HTTPS** to work.
- The practical defences, in order of strength:
  1. **Remove** the web enrollment role if nobody needs it.
  2. If it is needed, require **HTTPS** and enable **EPA** on the IIS site, and turn off HTTP bindings.
  3. Reduce NTLM across the domain (see the authentication module), and enable **SMB signing** and **LDAP signing and channel binding** so other relay targets are closed too.
  4. Do not run the CA role on a domain controller, so one relayed certificate does not hand over everything.
- Microsoft published guidance on this after the **PetitPotam** coercion technique became public (KB5005413). Patch the CA and domain controllers, and follow that guidance rather than relying on a patch alone.
- Detection: look for certificate requests where the requester is a computer account but the request came from an unexpected IP address (the CA logs the request, and IIS logs record the client address).

### In practice
- Find out whether web enrollment is installed on the CA:

```powershell
Get-WindowsFeature ADCS-Web-Enrollment, ADCS-Enroll-Web-Svc, ADCS-Enroll-Web-Pol | Select-Object Name, InstallState
```

- Remove the role if it is not needed:

```powershell
Uninstall-AdcsWebEnrollment
Uninstall-WindowsFeature ADCS-Web-Enrollment
```

- Check the IIS bindings on the CA, then confirm only HTTPS is bound:

```powershell
Import-Module WebAdministration
Get-WebBinding -Name 'Default Web Site' | Select-Object protocol, bindingInformation
```

- In **IIS Manager**, select the `CertSrv` application, open **Authentication**, select **Windows Authentication**, then **Advanced Settings**, and set **Extended Protection** to **Required** (test this first: older clients may not support it).
- Look in the IIS log (`C:\inetpub\logs\LogFiles`) for requests to `/certsrv/` from addresses that are not your normal enrollment clients.
- Check whether the CA role shares a server with another role, and plan to separate them if it does.

### Common mistakes
- Leaving web enrollment installed "just in case" after a migration to auto-enrollment.
- Enabling HTTPS but not EPA, or turning on EPA while still accepting plain HTTP.
- Installing the CA on a domain controller to save a server.
- Thinking a firewall at the edge covers this. The relay happens inside the network.
- Applying one patch and considering the whole class of relay attacks closed.

### Key terms
- **NTLM relay**: forwarding a victim's NTLM authentication to another service so the attacker acts as the victim.
- **Coercion**: forcing a server to authenticate to a machine of the attacker's choosing.
- **EPA (Extended Protection for Authentication)**: a setting that binds authentication to the secure channel, so it cannot be replayed elsewhere.
- **Web enrollment**: the AD CS web pages where users request certificates.

## Lesson 3: Auditing templates with security tools

You do not have to review every template by hand. Several free tools list templates, CA settings and permissions and flag the risky ones. This lesson shows how to use them as a defender, how to read their output, and how to turn it into fixes.

### Key ideas
- **Locksmith** (from Trimarc, a PowerShell module) and **PSPKIAudit** scan AD CS and report known misconfigurations. **Purple Knight** and **PingCastle** include AD CS checks in a wider Active Directory assessment. Offensive tools such as Certify and Certipy find the same issues, and defenders use their output to see what an attacker would see. Use only the tools your organisation has approved, on systems you are authorised to assess.
- Tools report by ESC number. Treat each as a pointer to a pattern: learn what it means, then verify it in the template or CA setting instead of copying the tool's wording.
- **Triage by exposure.** A finding that any authenticated user can exploit comes before one that needs an existing admin. Ask: who can enroll, what can the certificate be used for, and can the result be used to sign in?
- **False positives happen.** A template may be flagged but protected by manager approval or by an authorised-signature requirement. A flagged template that is not published to any CA cannot be requested.
- **CA-level settings** are reported too. The classic one is the `EDITF_ATTRIBUTESUBJECTALTNAME2` flag on the CA (ESC6). If it is set, a requester can add any alternative subject name to any request. It should be off.
- **Permissions on the CA and on the PKI containers in Active Directory** (the `Public Key Services` container, the **NTAuthCertificates** object) are part of the review. Anyone who can write to them can influence which CAs are trusted.
- **Re-run the scan after every fix** and keep the before and after output. A clean second scan is your evidence that the fix worked.
- Scan regularly, for example monthly, and after any new template or CA change.

### In practice
- Run a read-only scan with Locksmith (install from the PowerShell Gallery, review the module first, and run it from an admin workstation):

```powershell
Install-Module -Name Locksmith -Scope CurrentUser
Invoke-Locksmith -Mode 0
```

Mode 0 reports issues in a table. Other modes can suggest or apply fixes, so read the documentation before using them in production.

- Check the CA setting behind ESC6 directly (on the CA):

```cmd
certutil -getreg policy\EditFlags
```

If the output includes `EDITF_ATTRIBUTESUBJECTALTNAME2`, turn it off and restart the CA service:

```cmd
certutil -setreg policy\EditFlags -EDITF_ATTRIBUTESUBJECTALTNAME2
net stop certsvc && net start certsvc
```

- List the CAs trusted for sign-in:

```cmd
certutil -viewstore -enterprise NTAuth
```

Every certificate listed should be a CA you recognise. Investigate any you do not.

- Build a findings table: ESC label, template or setting, how many users could exploit it, fix, owner, date fixed.
- Plan the fix order: first anything exploitable by all authenticated users, then findings needing group membership, then hygiene items.

### Common mistakes
- Running a tool with fix mode on production without understanding what it will change.
- Fixing only the tool's finding, such as clearing a flag, without asking why the template was built that way.
- Treating a clean scan as proof that AD CS is safe. Tools cover known patterns only.
- Installing scripts from the internet without reading them, on a machine that holds administrator credentials.
- Forgetting the CA's own settings and the AD containers, and checking only templates.

### Key terms
- **Locksmith / PSPKIAudit**: PowerShell tools that audit AD CS for known misconfigurations.
- **ESC6**: the pattern where the CA allows requesters to specify an alternative subject name in any request.
- **NTAuthCertificates**: the Active Directory object that lists the CAs trusted to issue certificates for sign-in.
- **Triage**: ordering findings by how easily and widely they can be abused.

## Lesson 4: CA hardening and the offline root

A CA is a high-value server. Whoever controls it can issue a certificate for any identity in the forest, so the CA, and above all the **root CA**, is a Tier 0 asset. Hardening means limiting who can administer it, protecting its keys, logging what it does, and keeping the root offline.

### Key ideas
- **Two-tier hierarchy.** An **offline root CA** signs only the certificates of the **issuing CAs** and then stays shut down. The online issuing CA issues day-to-day certificates. If the issuing CA is compromised, you revoke it and build a new one, while the root remains trusted.
- **Offline means offline.** The root is powered off or unplugged, not joined to the domain, and has no network connection. It is started only to sign the issuing CA certificate or to publish a new **CRL** (certificate revocation list). Its CRL must have a validity period long enough to be published on a sensible schedule (often 6 to 12 months).
- **Protect the private keys.** Use a **hardware security module (HSM)** or at least a TPM-backed or non-exportable key, and a strong key length and hash (RSA 2048 or larger, SHA-256 or stronger). Back up the CA keys and database, and store the backup as securely as the CA.
- **Separate CA roles.** AD CS has defined roles: **CA Administrator** (manages the CA), **Certificate Manager** (approves and revokes certificates) and **Auditor**. Assign them to separate people where you can, and keep the local Administrators group small. Enterprise Admins, Domain Admins and local administrators on the CA can control it.
- **Tier the server.** Only Tier 0 administrators sign in to the issuing CA. Do not run unrelated roles (web, file, print) on it, and keep it patched.
- **Audit the CA.** Turn on the audit filter on the CA and the advanced audit subcategory **Certification Services**. Useful events are **4886** (certificate request received), **4887** (certificate issued), **4888** (request denied), **4899** and **4900** (template changed). Send these to your central log collection (see the centralized logging module).
- **Publish revocation information** (CRL distribution points and OCSP) at addresses clients can reach, and monitor that the CRL is not about to expire. An expired CRL stops certificate validation.
- Plan for a **compromise**: know how you would revoke the issuing CA, publish a new CRL, and rebuild. Test the restore procedure.

### In practice
- Check which roles hold permissions on the CA, in `certsrv.msc`: right-click the CA, **Properties**, **Security** tab. Look for broad groups.
- Turn on full CA auditing and the matching OS audit subcategory:

```cmd
certutil -setreg CA\AuditFilter 127
auditpol /set /subcategory:"Certification Services" /success:enable /failure:enable
net stop certsvc && net start certsvc
```

- Back up the CA (database and private key) to a protected location:

```powershell
Backup-CARoleService -Path 'D:\CABackup' -Password (Read-Host -AsSecureString 'Backup password')
```

- Check when the current CRL expires:

```cmd
certutil -URL http://pki.contoso.example/CertEnroll/ContosoRoot.crl
certutil -dump C:\Windows\System32\CertSrv\CertEnroll\ContosoRoot.crl
```

(The URL and file name are examples. Use your own CRL distribution point.)

- Write the root CA's start-up procedure: who may power it on, where the keys and passwords are kept, what is signed or published, and how it is shut down again and logged.

### Common mistakes
- Keeping the root CA online and domain-joined because it is easier to manage.
- Letting the CRL expire on an offline root, so every certificate chain fails to validate.
- Using one CA for everything, with an exportable key, and no backup.
- Letting large groups (all IT staff) hold CA Administrator rights.
- Turning on auditing at the OS level but forgetting the CA's own `AuditFilter`, so no certificate events are written.

### Key terms
- **Offline root CA**: a root CA kept powered off and disconnected, used only to sign subordinate CAs and CRLs.
- **Issuing CA**: the online CA that issues certificates to users, computers and services.
- **HSM (hardware security module)**: a device that stores keys and performs cryptographic operations without exposing the key.
- **CRL (certificate revocation list)**: a signed list of certificates that are no longer trusted.

## Lesson 5: Certificate-based authentication and strong mapping

Certificates can be used to sign in to Windows through Kerberos (**PKINIT**) or Schannel. The domain controller must decide which account a certificate belongs to. If that link is weak, one certificate can be accepted for the wrong account. **Strong certificate mapping** closes that gap.

### Key ideas
- When a certificate is used to sign in, the domain controller maps it to an Active Directory account. The old method uses the **user principal name (UPN)** or DNS name in the certificate's subject alternative name. If a certificate for another account can be obtained with a matching name, it is accepted.
- **Strong mapping** ties the certificate to a specific account in a way that cannot be spoofed by a name. Two forms matter: the **SID extension** (a security identifier embedded in the certificate by the CA, object ID `1.3.6.1.4.1.311.25.2`) and **explicit mappings** in the account's `altSecurityIdentities` attribute that use strong formats (such as issuer plus serial number, or the public key hash).
- Microsoft introduced this in **KB5014754** (May 2022) after the Certifried vulnerability (CVE-2022-26923). The domain controller setting is the registry value `StrongCertificateBindingEnforcement` under `HKLM\SYSTEM\CurrentControlSet\Services\Kdc`: `0` disabled, `1` compatibility mode (logs and allows weak mappings if the account is strongly mapped elsewhere), `2` full enforcement (rejects weak mappings).
- Microsoft moved the default stage to enforcement on a published schedule. Always confirm the current stage on Microsoft Learn before changing settings, because enforcement dates have moved before.
- Certificates issued **before** the update, or from templates with the setting that disables the security extension (`CT_FLAG_NO_SECURITY_EXTENSION` in `msPKI-Enrollment-Flag`), do not have the SID. They fail under full enforcement unless mapped explicitly or reissued.
- Events on the **domain controller** (System log, source **Kdcsvc**) tell you which logons would fail: **39** and **41** for certificates without a strong mapping, and **40** when the certificate predates the account. Fix these in compatibility mode before you enforce.
- Other certificate-based sign-in concerns: smart card and Windows Hello for Business certificates, and any custom template that allows client authentication, should be reviewed together with Lessons 1 to 3.

### In practice
- Check the enforcement mode on a domain controller:

```powershell
Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Services\Kdc' -Name StrongCertificateBindingEnforcement -ErrorAction SilentlyContinue
```

No value means the operating system default for your update level applies. Check the Microsoft documentation for what that default is.

- Find strong-mapping warnings in the System log on each domain controller:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'System'; ProviderName = 'Microsoft-Windows-Kerberos-Key-Distribution-Center'; Id = 39, 40, 41 } -MaxEvents 50 -ErrorAction SilentlyContinue |
    Select-Object TimeCreated, Id, Message
```

- Read a user's explicit mappings:

```powershell
Get-ADUser jsmith -Properties altSecurityIdentities | Select-Object Name, altSecurityIdentities
```

- Look for templates that omit the SID extension, from the same listing used in Lesson 1, by adding `msPKI-Enrollment-Flag` to the properties and checking for the `0x80000` bit.
- Make a plan: list the certificates that would fail, reissue them from templates that include the SID, then move the domain controllers to full enforcement and monitor for failures.

### Common mistakes
- Moving to full enforcement without first checking the Kdcsvc events, and locking out smart card or Wi-Fi users.
- Relying on UPN-only mapping because "it has always worked".
- Reissuing certificates but leaving old ones valid. Revoke or let the old ones expire, and remove stale `altSecurityIdentities` entries.
- Forgetting non-Windows devices (network equipment, VPN) that use certificates and need the same attention.
- Assuming that disabling the security extension on a template is harmless.

### Key terms
- **PKINIT**: the Kerberos extension that allows a certificate to be used instead of a password for sign-in.
- **Strong mapping**: a certificate-to-account link that cannot be forged by choosing a matching name.
- **SID extension**: a certificate field that carries the account's security identifier.
- **altSecurityIdentities**: the Active Directory attribute that holds explicit certificate mappings for an account.
