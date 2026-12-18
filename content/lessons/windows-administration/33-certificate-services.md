# Module 33: Certificate Services

When a browser says "Your connection is not private" on an internal website, the cause is usually a certificate nobody trusts: a self-signed one, or one with the wrong name. Running your own certificate authority (CA) fixes this for the whole company. Windows Server includes one, called **Active Directory Certificate Services (AD CS)**. This module covers what a public key infrastructure is, how to install a CA, how to design certificates with templates, how computers get them, and how to cancel one that should no longer be trusted.

## Lesson 1: PKI basics

A **public key infrastructure (PKI)** is the set of tools and rules that lets a computer decide whether to trust another computer or person it has never met. It rests on one idea: a **certificate** is a signed statement saying "this name belongs to this public key", signed by someone you already trust.

### Key ideas
- Certificates use **key pairs**. The **private key** is kept secret by the owner. The **public key** is shared in the certificate. Something signed with the private key can be checked by anyone with the public key.
- A certificate holds the subject (who it is for), the public key, the issuer, validity dates, what it may be used for, and the issuer's signature. For websites, the names a certificate covers belong in the **Subject Alternative Name (SAN)** field. Current browsers match the SAN, not the older Common Name.
- A **certificate authority (CA)** is the issuer. Clients trust a certificate if its signature chains back to a CA in their **Trusted Root Certification Authorities** store.
- A **root CA** signs its own certificate. A **subordinate (issuing) CA** has a certificate signed by a higher CA. Large organisations often keep the root CA offline and let subordinates issue certificates day to day, because losing control of a root key is a disaster.
- AD CS has two CA types. An **Enterprise CA** is joined to Active Directory. It uses templates, publishes into the directory and can issue certificates automatically. A **Standalone CA** is not tied to AD and is used for offline roots or for devices outside the domain.
- Domain-joined computers automatically trust an Enterprise root CA, because it publishes its certificate to AD. Computers outside the domain, phones and other devices must have the root certificate installed some other way.
- A public CA (the kind browsers already trust) is the right choice for sites the public uses. An internal CA is for internal names such as `intranet.harborline.local`, which a public CA will not certify.

### In practice
- Open a certificate in Windows to read it: double-click a `.cer` file, or use `certlm.msc` (computer store) or `certmgr.msc` (your own store).
- Look at the **Certification Path** tab to see the chain from the certificate up to its root. A broken chain, an expired date or a name mismatch explains most warnings.
- List what a computer trusts:

```powershell
Get-ChildItem Cert:\LocalMachine\Root | Format-Table Subject, NotAfter, Thumbprint
```

- Inspect one certificate file from the command line:

```cmd
certutil -dump intranet.cer
```

### Common mistakes
- Thinking encryption alone proves identity. A self-signed certificate encrypts traffic but nobody has vouched for who is on the other end.
- Giving a website certificate only a Common Name and no SAN, so modern browsers still reject it.
- Treating the private key as ordinary data. If it is copied or emailed, the certificate is no longer trustworthy.
- Using an internal CA for a public website. Outside visitors do not trust it.

### Key terms
- **PKI**: the CAs, certificates, policies and tools that provide trust.
- **Certificate**: a signed statement linking a name to a public key.
- **Private key / public key**: the secret half and the shareable half of a key pair.
- **CA**: the authority that issues and signs certificates.
- **Enterprise CA / Standalone CA**: an AD-integrated CA, and one that is not.
- **SAN**: Subject Alternative Name, the list of names a certificate is valid for.

## Lesson 2: Install a certificate authority

The CA is a high-value server. Whoever controls it can issue certificates your computers will trust, so plan it before you install it, because some choices cannot be changed afterwards.

### Key ideas
- The role is **Active Directory Certificate Services**. Its role service for a CA is **Certification Authority** (`ADCS-Cert-Authority`). Other role services, such as web enrollment, are optional.
- Installing an Enterprise CA needs an account that is a member of **Enterprise Admins** (or has equivalent rights), because the CA writes objects into the forest configuration.
- Decide these before installing, because they cannot be changed later: the **CA name** (it appears in every certificate) and the server's name and domain membership. Moving or renaming a CA server breaks it.
- Choose a key length of at least 2048 bits for RSA and a modern hash such as SHA-256. Avoid SHA-1.
- A small organisation often runs a single Enterprise Root CA. This is simple, but it keeps the root key on a server that is online. A two-tier design, with an offline root and an online issuing CA, is safer and is the common choice for production.
- Do not put the CA on a domain controller. Give it its own server and back it up: the CA database and its private key are the thing you cannot afford to lose.
- The CA writes its settings and issued-certificate database to disk and publishes its certificate and revocation lists. Keep time correct (module 37 covers this), because certificate dates matter.

### In practice
- Install the role service and its management tools:

```powershell
Install-WindowsFeature -Name ADCS-Cert-Authority -IncludeManagementTools
```

- Configure it as an Enterprise Root CA named `Harborline Root CA`:

```powershell
Install-AdcsCertificationAuthority -CAType EnterpriseRootCa `
  -CACommonName "Harborline Root CA" `
  -CryptoProviderName "RSA#Microsoft Software Key Storage Provider" `
  -KeyLength 2048 -HashAlgorithmName SHA256 `
  -ValidityPeriod Years -ValidityPeriodUnits 10
```

- Check that it is running and open the console:

```powershell
Get-Service certsvc
certutil -ping
```

Then run `certsrv.msc` (Certification Authority). The CA's name appears in the left pane.

- Back up the CA from the console: right-click the CA > **All Tasks** > **Back up CA**. Include the private key and the CA database, and protect the backup with a password and a safe location.
- On a domain-joined computer, confirm that the root is trusted: `Get-ChildItem Cert:\LocalMachine\Root | Where-Object Subject -like "*Harborline*"`. It can take a Group Policy refresh (`gpupdate /force`) to appear.

### Common mistakes
- Installing the CA on a domain controller or on a server that will be renamed or retired soon.
- Choosing a careless CA name, then living with it for ten years.
- Making no backup of the CA key, so a failed disk means every certificate must be reissued from a new CA.
- Leaving the CA's management open to many administrators. Limit who can manage it.

### Key terms
- **AD CS**: Active Directory Certificate Services, the Windows PKI server role.
- **Enterprise Root CA**: the top-level, AD-integrated CA.
- **Subordinate CA**: a CA whose certificate is signed by another CA.
- **Offline root**: a root CA kept powered off except when needed.
- **`certsrv.msc`**: the Certification Authority console.

## Lesson 3: Certificate templates

A **certificate template** is a stored set of rules for one kind of certificate: its purpose, key size, validity period, and which users or computers may request it. Enterprise CAs only issue certificates from templates, which makes certificates consistent and lets you control who can get them.

### Key ideas
- Windows ships with built-in templates, such as **Web Server**, **Computer** and **User**. The built-in ones are read-only. To change one, **duplicate** it and edit the copy.
- A template has a display name and a **template name** with no spaces. Commands and scripts use the template name.
- Important settings are the **validity period** and **renewal period**, the **key length**, the **Subject Name** (built from AD, or supplied in the request) and the **extensions** that say what the certificate is for, such as Server Authentication.
- The **Security** tab decides who can use a template. A user or computer needs **Read** and **Enroll** to request one, and **Autoenroll** to get it automatically.
- The Web Server template normally has the subject supplied in the request, because a web server's name is chosen by the person who runs it. The Computer template builds the name from AD.
- Creating a template does not make it available. The CA must **issue** it: a template is only offered by the CAs it has been added to.
- Give a template only the rights it needs. Allowing everyone to enroll for a certificate that can prove a server's identity is a security hole.

### In practice
- Open **Certificate Templates** with `certtmpl.msc`. Right-click **Web Server** > **Duplicate Template**. On the **General** tab name it `Harborline Web` (template name `HarborlineWeb`) and set the validity period. On **Security**, give your web server group **Read** and **Enroll**.
- In `certsrv.msc`, right-click **Certificate Templates** > **New** > **Certificate Template to Issue**, then pick `Harborline Web`.
- Or add it in PowerShell on the CA:

```powershell
Add-CATemplate -Name "HarborlineWeb"
Get-CATemplate
```

- Remove a template from a CA when it is no longer wanted: `Remove-CATemplate -Name "HarborlineWeb"`.
- Template changes are stored in Active Directory, so allow time for replication before testing from another site.

### Common mistakes
- Trying to edit a built-in template instead of duplicating it.
- Creating the template but never issuing it from the CA, then wondering why nobody can see it.
- Using the display name where a command needs the template name.
- Giving **Domain Users** or **Authenticated Users** the **Enroll** right on a powerful template.

### Key terms
- **Certificate template**: the rules for a type of certificate.
- **Template name**: the short, space-free identifier used by tools.
- **Enroll / Autoenroll**: the permissions to request a certificate, and to have it requested automatically.
- **Extension**: a certificate field that says what it may be used for.
- **`certtmpl.msc`**: the Certificate Templates console.

## Lesson 4: Enrollment and auto-enrollment

**Enrollment** is the process of requesting a certificate and installing it with its private key. You can do it by hand for one server, or let Group Policy do it for every computer.

### Key ideas
- A request has two parts. The requester creates a key pair and sends the CA the public key and the details it wants. The CA checks the template and permissions, signs, and returns the certificate. The private key never leaves the requester.
- Manual enrollment uses the **Certificates** console (`certlm.msc` for a computer, `certmgr.msc` for a user), the `certreq` tool, or PowerShell's `Get-Certificate`.
- **Auto-enrollment** lets domain computers and users request and renew certificates with no action from anyone. It needs three things: an Enterprise CA, a template with the **Autoenroll** permission, and a Group Policy setting that turns auto-enrollment on.
- The Group Policy setting is **Certificate Services Client - Auto-Enrollment** under **Computer Configuration > Policies > Windows Settings > Security Settings > Public Key Policies**. Set it to **Enabled**, and select the options to renew expired certificates and update certificates that use templates.
- Auto-enrollment is the way to keep certificates renewed. Expired certificates are one of the most common causes of outages.
- Auto-enrollment only works for templates that need no input from the person asking. A template with the subject supplied in the request, such as Web Server, cannot be auto-enrolled.
- A certificate for a web server must be bound to the site in IIS (module 34) before browsers use it.

### In practice
- Request a certificate with PowerShell, from the computer that needs it. This works for a template that builds its subject from AD:

```powershell
Get-Certificate -Template "Machine" -CertStoreLocation Cert:\LocalMachine\My
```

- For a web server, create an INF file that lists the names (the SAN), then use `certreq`:

```cmd
certreq -new intranet.inf intranet.req
certreq -submit -attrib "CertificateTemplate:HarborlineWeb" intranet.req intranet.cer
certreq -accept intranet.cer
```

The `-new` step creates the key pair, `-submit` sends the request to the CA, and `-accept` installs the issued certificate and joins it to the private key. The CA may ask which CA to use; pick `Harborline Root CA`.
- Turn on auto-enrollment: edit a GPO linked to the domain or an OU, enable the policy above, then run `gpupdate /force` on a client.
- Trigger an immediate attempt on a client, then check the store:

```cmd
certutil -pulse
```

```powershell
Get-ChildItem Cert:\LocalMachine\My | Format-Table Subject, NotAfter, Thumbprint
```

- If a request fails, check the CA's **Failed Requests** node in `certsrv.msc`, and the Application log on the client.

### Common mistakes
- Leaving off the SAN on a web server request, so the certificate is rejected for a name mismatch.
- Setting up auto-enrollment in Group Policy but forgetting the **Autoenroll** permission on the template, or the other way round.
- Expecting a request to succeed when the client cannot reach the CA, or when the template was not issued.
- Exporting the private key to move a certificate around, and leaving copies behind.

### Key terms
- **Enrollment**: requesting, receiving and installing a certificate.
- **Auto-enrollment**: automatic enrollment and renewal through Group Policy and template permissions.
- **`certreq`**: the command-line tool for creating, submitting and accepting requests.
- **`Get-Certificate`**: the PowerShell cmdlet that requests a certificate from an Enterprise CA.
- **Certificate store**: where a computer or user keeps certificates (`Cert:\LocalMachine\My`).

## Lesson 5: Revocation

A certificate has an end date, but sometimes it has to stop being trusted sooner: the private key was stolen, the server was retired, or the certificate was issued by mistake. **Revocation** is how a CA announces that.

In the diagram, a server gets its certificate from an issuing CA whose root stays offline, then a client checks the CRL or OCSP responder before it trusts the certificate.

{{visual:pki-issue-and-revoke}}

### Key ideas
- A CA revokes a certificate by adding its serial number to a **certificate revocation list (CRL)**: a signed list that the CA publishes at regular intervals.
- A **delta CRL** lists only changes since the last full CRL, so clients download less.
- Each certificate carries a **CRL Distribution Point (CDP)** extension, which tells clients where to fetch the list, and an **Authority Information Access (AIA)** extension, which tells clients where to fetch the CA's own certificate. Clients can also ask an **OCSP** responder about one certificate, if the CA has one.
- By default, a CA publishes a full CRL weekly and a delta CRL daily. Revoking a certificate does not update the list at once. Publish a new CRL if the change is urgent.
- The CDP must be **reachable by every client that checks it**. Clients on the network usually can fetch it from Active Directory (LDAP) or over HTTP. Computers outside the domain need an HTTP location. If the list cannot be found or is expired, many applications treat the certificate as invalid.
- Revocation has a reason code, such as key compromise or cessation of operation. It is recorded in the list.
- A revoked certificate is permanent. A certificate placed on hold can be released, but most uses do not need that.
- When a CA's own key is compromised, every certificate it ever issued is at risk, which is why the CA key is protected so carefully.

### In practice
- Revoke from the console: in `certsrv.msc`, open **Issued Certificates**, right-click the certificate > **All Tasks** > **Revoke Certificate**, choose a reason.
- Or revoke from the command line using the certificate's serial number:

```cmd
certutil -revoke <serial number> 1
```

(Reason code `1` is key compromise. Use `certutil -revoke` with no reason for "unspecified".)
- Publish a new CRL straight away:

```cmd
certutil -crl
```

- See where clients will look, and check each location works:

```cmd
certutil -verify -urlfetch intranet.cer
```

- Review the CDP and AIA locations in the CA's properties on the **Extensions** tab. After you change them, publish a new CRL and reissue any certificates that need the new location.
- Make the HTTP location available. The CA publishes CRL files to its `CertEnroll` folder; serve them from a web server that clients can reach.

### Common mistakes
- Revoking a certificate and assuming clients see it immediately.
- Never testing the CDP from a client, so the first revocation check fails in production.
- Letting the CRL expire, because nobody noticed the CA service stopped publishing.
- Revoking the wrong certificate. Check the serial number and subject before you click.

### Key terms
- **Revocation**: cancelling trust in a certificate before it expires.
- **CRL / delta CRL**: the published list of revoked certificates, and its small update.
- **CDP**: CRL Distribution Point, the place clients fetch the list.
- **AIA**: Authority Information Access, where clients find the issuer's certificate.
- **OCSP**: a service that answers whether one certificate is revoked.

## Lesson 6: Two-tier PKI design and certificate monitoring

Lessons 2 to 5 built a single enterprise CA. That is fine for a lab, but it puts the most valuable key in the company on a server that is joined to the domain and online all day. A **two-tier PKI** splits the job: a root CA that is kept offline and almost never used, and one or more issuing CAs that do the daily work. Once the hierarchy exists, you also have to watch it, because an expired CA certificate or CRL breaks everything beneath it.

### Key ideas
- In a **two-tier hierarchy**, the **root CA** signs only the certificates of the **subordinate (issuing) CAs**. The issuing CAs issue certificates to users, computers and services.
- The root CA is usually a **standalone CA**, not joined to the domain, and is **turned off or kept offline** between uses. If an attacker never reaches the root key, the whole hierarchy can be recovered by replacing a compromised issuing CA.
- The issuing CA is usually an **enterprise CA**, so it works with Active Directory, certificate templates and auto-enrollment (lessons 3 and 4).
- Validity periods nest: the root certificate lasts longest (often 10 to 20 years), each issuing CA certificate is shorter (often 5 to 10 years), and the certificates it issues are shorter again. A CA cannot issue a certificate that outlives its own.
- An offline root cannot publish revocation data by itself. Give its CRL a long validity (for example six months to a year) and put a reminder in the calendar to power it on, publish a new CRL and copy it to the distribution points before the old one expires. Until then, every certificate chain that includes that CA fails revocation checking once the root's CRL is stale.
- Clients must trust the root. Publish the root certificate and CRL to Active Directory so domain members get them automatically, and to an HTTP location for devices outside the domain.
- **Monitoring** means watching certificate and CA expiry dates, CRL freshness, CDP and AIA reachability, and the health of the CA service. Most PKI outages are an expiry nobody saw coming.
- Back up the CA database and private key. Without a backup, a lost CA cannot be restored to issue under the same name.

### In practice
- Publish the offline root's certificate and CRL into Active Directory from a domain-joined machine, after copying the files across on removable media (adapt the file names to your own):

```cmd
certutil -dspublish -f RootCA.crt RootCA
certutil -dspublish -f RootCA.crl
```

- On the offline root, publish a new CRL when it is due:

```cmd
certutil -crl
```

- Check the whole PKI at once. Open the **Enterprise PKI** snap-in (`pkiview.msc`, part of the AD CS management tools). It shows each CA, its certificate, and whether its CDP and AIA locations are reachable, with a status for each.
- Check the revocation locations a certificate points to, and whether they work:

```cmd
certutil -verify -urlfetch intranet.cer
```

- Find certificates on a server that expire within 30 days:

```powershell
Get-ChildItem Cert:\LocalMachine\My |
  Where-Object NotAfter -lt (Get-Date).AddDays(30) |
  Select-Object Subject, NotAfter, Thumbprint
```

- Back up a CA, including its private key, to a folder (you are asked to set a password for the key):

```powershell
Backup-CARoleService -Path C:\CABackup -Password (Read-Host -AsSecureString "Backup password")
```

- Store backups and the root's media away from the CA itself, and test a restore on a spare machine at least once.

### Common mistakes
- Building a single online root CA because it is quicker, then having no way to recover from a key compromise.
- Joining the offline root to the domain, or leaving it powered on and on the network.
- Setting a short root CRL validity, then forgetting to power the root on before it expires, so every certificate chain starts failing at once.
- Publishing the root certificate to the CA only, not to Active Directory or an HTTP location.
- Not alerting on expiry dates. The CA certificate, the web server certificates and the CRL all have one.
- Taking a backup of the CA database but not the private key.

### Key terms
- **Two-tier PKI**: a hierarchy with an offline root CA and one or more online issuing CAs.
- **Offline root CA**: a standalone root kept powered off and disconnected except for rare signing tasks.
- **Subordinate (issuing) CA**: a CA whose certificate is signed by the root and which issues certificates to users, devices and services.
- **Standalone CA**: a CA that does not use Active Directory or templates.
- **PKIView (Enterprise PKI)**: the console that shows the health of each CA and its revocation locations.
