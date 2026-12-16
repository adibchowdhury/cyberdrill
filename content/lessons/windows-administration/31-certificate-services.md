# Module 31: Certificate Services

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
- The CA writes its settings and issued-certificate database to disk and publishes its certificate and revocation lists. Keep time correct (module 35 covers this), because certificate dates matter.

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
- A certificate for a web server must be bound to the site in IIS (module 32) before browsers use it.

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
