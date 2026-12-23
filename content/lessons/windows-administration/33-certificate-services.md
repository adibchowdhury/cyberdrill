# Module 33: Certificate Services

When a browser says "Your connection is not private" on an internal website, the cause is usually a certificate nobody trusts: a self-signed one, or one with the wrong name. Running your own certificate authority (CA) fixes this for the whole company. Windows Server includes one, called **Active Directory Certificate Services (AD CS)**. This module covers what a public key infrastructure is, how to install a CA, how to design certificates with templates, how computers get them, and how to cancel one that should no longer be trusted.

## Lesson 1: PKI basics

When you open `https://intranet.harborline.local` in a browser, two things have to happen. The traffic between you and the server must be scrambled so that nobody on the network can read it, and you must be sure that the server answering really is Harborline's intranet and not a copy set up by an attacker. A **public key infrastructure (PKI)** is the collection of tools, servers and rules that provides both. It lets a computer decide whether to trust another computer or person it has never met. By the end of this lesson you should be able to explain how a certificate proves a name, what a certificate authority does, why clients trust some certificates and refuse others, and when to use an internal CA instead of a public one.

### Key pairs: a lock anyone can close and only you can open

PKI is built on **key pairs**. Two mathematically linked keys are created together: a **private key**, which the owner keeps secret, and a **public key**, which can be handed to anyone. What one key does, only the other can undo. If a message is scrambled with the public key, only the private key can unscramble it. If something is signed with the private key, anyone holding the public key can check that the signature is genuine and that the content has not changed, but nobody can forge it without the private key.

That solves the scrambling problem: a browser can use the server's public key to set up an encrypted session that only the server can complete. But it raises a second problem. How does the browser know that the public key it was given really belongs to the intranet server, and not to an attacker who sent his own?

### Certificates: a signed statement of who owns a key

A **certificate** answers that question. It is a small file that says "this name belongs to this public key", and it is signed by someone the client already trusts. A certificate holds the **subject** (who it is for), the public key, the **issuer** (who signed it), the dates between which it is valid, what it may be used for, and the issuer's signature. For websites, the names the certificate covers belong in the **Subject Alternative Name (SAN)** field. Current browsers match the name you typed against the SAN and ignore the older Common Name, so a certificate with a Common Name and no SAN is rejected even if the name looks right.

Think of a passport. The passport says who you are, but you believe it because a government you trust issued it and it is hard to forge. A certificate works the same way, and the **certificate authority (CA)** is the government.

### How trust travels: chains and roots

A computer cannot trust every CA in the world, so each one keeps a list. Windows stores the list in the **Trusted Root Certification Authorities** store. A client trusts a certificate if its signature chains back, through zero or more intermediate CAs, to a CA in that store.

A **root CA** signs its own certificate, since there is nobody above it. A **subordinate (issuing) CA** has a certificate signed by a higher CA. When the browser receives the intranet server's certificate, it sees the issuer's name, looks for that issuer's certificate, and keeps climbing until it reaches a root it already trusts. If the chain is broken, expired, or ends at a root the computer has never heard of, the browser shows a warning. Large organisations often keep the root CA switched off and let subordinates issue certificates day to day, because losing control of a root key would force every certificate to be replaced.

### Two kinds of CA in Windows

AD CS offers two CA types. An **Enterprise CA** is joined to Active Directory. It issues certificates from templates (lesson 3), publishes its own certificate into the directory, and can issue automatically. A **Standalone CA** is not tied to Active Directory, so it is used for offline root CAs and for devices outside the domain.

Because an Enterprise root publishes its certificate to the directory, domain-joined computers automatically trust it. Computers outside the domain, phones and other devices have to receive the root certificate some other way.

### Public or internal CA

A **public CA** is one whose root is already in every browser, such as the commercial authorities. Use it for sites the public visits, because visitors cannot be asked to install your root. A public CA will not certify private names such as `intranet.harborline.local`, though, since nobody can prove they own a name that does not exist on the internet. An internal CA is the answer for those: you control the issuing, it costs nothing per certificate, and you can automate renewals. The price is that you must run it carefully, which the rest of this module covers.

### In practice

You will spend a lot of time reading certificates. Double-click a `.cer` file, or open `certlm.msc` for the computer's store or `certmgr.msc` for your own. On the **Certification Path** tab you can follow the chain from the certificate up to its root. A broken chain, an expired date or a name that is not in the SAN explains most warnings.

List what a computer trusts:

```powershell
Get-ChildItem Cert:\LocalMachine\Root | Format-Table Subject, NotAfter, Thumbprint
```

`Cert:\` is a drive that PowerShell provides for the certificate stores. `LocalMachine\Root` is the computer's trusted roots. The thumbprint is a fingerprint that identifies each certificate uniquely.

Inspect one certificate file from the command line:

```cmd
certutil -dump intranet.cer
```

The output shows the subject, issuer, dates, SAN and extensions, which is often quicker than the console.

### Common mistakes

- Thinking encryption alone proves identity. A self-signed certificate encrypts traffic but nobody has vouched for who is on the other end.
- Giving a website certificate only a Common Name and no SAN, so modern browsers still reject it.
- Treating the private key as ordinary data. If it is copied or emailed, the certificate is no longer trustworthy.
- Using an internal CA for a public website. Outside visitors do not trust it.

### Key ideas

- A key pair has a secret private key and a shareable public key. A signature made with one is checked with the other.
- A certificate links a name to a public key and is signed by a CA the client trusts.
- Trust follows a chain from the certificate to a root in the Trusted Root store.
- Enterprise CAs work with Active Directory. Standalone CAs do not.
- Use a public CA for public sites and an internal CA for internal names.

### Key terms

- **PKI**: the CAs, certificates, policies and tools that provide trust.
- **Certificate**: a signed statement linking a name to a public key.
- **Private key / public key**: the secret half and the shareable half of a key pair.
- **CA**: the authority that issues and signs certificates.
- **Enterprise CA / Standalone CA**: an AD-integrated CA, and one that is not.
- **SAN**: Subject Alternative Name, the list of names a certificate is valid for.

## Lesson 2: Install a certificate authority

A CA is a high-value server. Whoever controls it can issue certificates that every computer in the company will trust, which means they could impersonate any server or person. So you plan a CA before you install it, because some choices cannot be changed afterwards. In this lesson you will learn what to decide first, what the install needs, how to install and check an Enterprise Root CA, and how to back it up.

### What to decide before you install

The two most important decisions are about names. The **CA name** appears in every certificate the CA issues, so a careless choice such as `test1` stays visible for the life of the CA. Choose a name that tells people who runs it: `Harborline Root CA`. The server's own name and its domain membership are also fixed once the CA is installed. Renaming a CA server or moving it to another domain breaks the CA, so pick a server you expect to keep, and never use one that is about to be renamed or retired.

The CA should not share a machine with other roles, and it should not be a domain controller. Give it its own server. It also needs correct time, because certificate dates matter and a CA with a wrong clock issues certificates that look expired or not yet valid. Module 37 covers time in a domain.

### Choosing the design

A small organisation often runs a single **Enterprise Root CA**. It is simple and works well in a lab. Its weakness is that the root key sits on an online server joined to the domain, so anyone who takes over that server could issue certificates. The safer design, covered in lesson 6, uses an offline root and an online issuing CA. If you are learning, install the single CA now. If you are building for production, plan the two tiers from the start, since moving later means reissuing certificates.

### Key length and hash

Choose an RSA key of at least 2048 bits, and a modern hash such as SHA-256. Avoid SHA-1, which is considered weak and which modern clients are dropping. The validity period of a root CA is long because everything below it depends on it, commonly ten years or more. That length is also a reason to choose strong settings now: you cannot strengthen a key later without issuing a new root and replacing every certificate beneath it, so a choice that looks fine today has to survive a decade of advances in computing power.

The private key itself is stored by a **cryptographic provider**, the component that creates and protects keys. The Microsoft Software Key Storage Provider keeps the key on the server's disk, protected by Windows. Organisations with higher requirements use a hardware security module, a dedicated device from which the key can never be copied. For a first CA the software provider is acceptable, but then physical and administrative protection of the server matters even more.

### What the install needs

The role is **Active Directory Certificate Services**, and its role service for a CA is **Certification Authority** (`ADCS-Cert-Authority`). Other role services, such as web enrollment, are optional and add attack surface, so install only what you need.

An Enterprise CA writes objects into the forest's configuration, so installing one requires an account that is a member of **Enterprise Admins** or has equivalent rights. This is deliberate: it keeps the decision to run a CA that the whole forest will trust with the people who are trusted to make it.

### Looking after it

The CA's database of issued certificates and its private key are the two things you cannot afford to lose. If the disk fails and you have no backup, every certificate must be reissued from a brand new CA, and every computer must be told to trust it. Back up the CA after installing and after any significant change, store the backup away from the server, protect it with a password, and test a restore once. Limit who can manage the CA, because anyone with that right can issue certificates.

The CA role separates duties on purpose. A **CA administrator** manages the CA's settings, while a **certificate manager** approves requests and revokes certificates, and the two groups can be given to different people. In a small team the same person often does both, but it is worth knowing that the roles exist, because auditors ask who could issue a certificate and the answer should be a short list. After installation, also check the audit settings of the CA, so that issuing and revoking leave a record you can read later.

### In practice

Install the role service and its management tools:

```powershell
Install-WindowsFeature -Name ADCS-Cert-Authority -IncludeManagementTools
```

Configure it as an Enterprise Root CA named `Harborline Root CA`:

```powershell
Install-AdcsCertificationAuthority -CAType EnterpriseRootCa `
  -CACommonName "Harborline Root CA" `
  -CryptoProviderName "RSA#Microsoft Software Key Storage Provider" `
  -KeyLength 2048 -HashAlgorithmName SHA256 `
  -ValidityPeriod Years -ValidityPeriodUnits 10
```

`-CAType EnterpriseRootCa` makes it an AD-integrated root. The provider name selects where the private key is stored, and the last two lines set the key size, hash and ten-year life. The backtick at the end of a line continues the command on the next.

Check that it is running and open the console:

```powershell
Get-Service certsvc
certutil -ping
```

`certsvc` is the Certificate Services service. `certutil -ping` asks the CA to respond. Then run `certsrv.msc` (Certification Authority), where the CA's name appears in the left pane.

To back up, right-click the CA in the console and choose **All Tasks** then **Back up CA**. Include the private key and the CA database, and protect the backup with a password.

On a domain-joined computer, confirm that the root is trusted:

```powershell
Get-ChildItem Cert:\LocalMachine\Root | Where-Object Subject -like "*Harborline*"
```

It can take a Group Policy refresh (`gpupdate /force`) before the certificate appears.

### Common mistakes

- Installing the CA on a domain controller or on a server that will be renamed or retired soon.
- Choosing a careless CA name, then living with it for ten years.
- Making no backup of the CA key, so a failed disk means every certificate must be reissued from a new CA.
- Leaving the CA's management open to many administrators. Limit who can manage it.

### Key ideas

- Decide the CA name and server first, because they cannot be changed later.
- Use RSA 2048 bits or more with SHA-256, and give the CA its own server, not a domain controller.
- Installing an Enterprise CA needs Enterprise Admins rights.
- Back up the CA database and key, and test restoring them.

### Key terms

- **AD CS**: Active Directory Certificate Services, the Windows PKI server role.
- **Enterprise Root CA**: the top-level, AD-integrated CA.
- **Subordinate CA**: a CA whose certificate is signed by another CA.
- **Offline root**: a root CA kept powered off except when needed.
- **`certsrv.msc`**: the Certification Authority console.

## Lesson 3: Certificate templates

Once the CA exists, someone has to decide what it will issue and to whom. A web server needs a certificate that proves its name. A laptop needs one to prove it belongs to the company. A user might need one to sign email. These differ in purpose, key size, lifetime and who may ask. A **certificate template** is a stored set of rules for one kind of certificate: its purpose, key size, validity period, and which users or computers may request it. An Enterprise CA issues certificates only from templates, which makes them consistent and lets you control who can get them. In this lesson you will learn what a template contains, how to build your own, and how to make it available.

### What a template controls

Think of a template as a form with the answers already filled in. The person requesting the certificate does not choose the key size or the lifetime. The template does.

The settings you will touch most are these. The **validity period** and **renewal period** say how long a certificate lasts and how long before expiry a renewal may start. A shorter life limits the damage if a key leaks, but means more renewals, which is why automation (lesson 4) matters. The **key length** and the cryptographic provider say how strong the key is. The **Subject Name** says where the name comes from: either built from the Active Directory account of whoever is enrolling, or supplied in the request. The **extensions** say what the certificate may be used for, such as Server Authentication, Client Authentication or Secure Email. A certificate used for the wrong purpose is refused by the software that checks it.

### Built-in templates and copies

Windows ships with templates such as **Web Server**, **Computer** and **User**. The built-in ones are read-only, so to change one you **duplicate** it and edit the copy. The copy has two names: a display name for people and a **template name** without spaces, which commands and scripts use. If you give `Harborline Web` the template name `HarborlineWeb`, any script has to use the second form.

Templates also carry a **version**. Windows Server has several template versions, and each newer version adds options, such as support for newer cryptography. Older clients may not be able to use the newest versions, so check what your oldest enrolling systems need before choosing a version. When you change a template that already has certificates out, existing certificates keep their old values until they renew, so a change to the key length or the lifetime takes effect gradually, at each renewal, and not all at once.

The two common examples illustrate the Subject Name setting. A web server's name is chosen by the person who runs it, so the Web Server template takes its subject from the request. The Computer template builds the name from the computer's own account in Active Directory, so nobody types anything, which is what makes it suitable for automatic enrollment.

### Who may use a template

A template is only useful if the right people can use it, and only if the wrong people cannot. The **Security** tab lists who has which permission. A user or computer needs **Read** and **Enroll** to request the certificate by hand, and **Autoenroll** to receive it automatically. Give a template only the rights it needs. If you let all Domain Users enroll for a certificate that proves a server's identity, anyone can request a certificate for any web server name and use it to impersonate that server. The more powerful the certificate, the narrower the group allowed to enroll.

### Templates must be issued

Creating a template does not make it available. Templates are stored in Active Directory, but each CA offers only the templates it has been told to **issue**. A common puzzle is a perfect template that nobody can see, because it was never added to the CA. Remember both steps: create the template, then issue it from the CA. If a user complains that a certificate type is missing from the list in their enrollment wizard, go through the chain of causes in order: whether the template is issued on this CA, whether the user has Read and Enroll, and whether the template has replicated to the domain controller the user is talking to. Because the template lives in the directory, wait for replication before testing from another site.

### In practice

Open **Certificate Templates** with `certtmpl.msc`. Right-click **Web Server** and choose **Duplicate Template**. On the **General** tab name it `Harborline Web`, with template name `HarborlineWeb`, and set the validity period. On **Security**, give your web server group **Read** and **Enroll**.

Next, in `certsrv.msc`, right-click **Certificate Templates**, choose **New**, then **Certificate Template to Issue**, and pick `Harborline Web`. Or add it in PowerShell on the CA:

```powershell
Add-CATemplate -Name "HarborlineWeb"
Get-CATemplate
```

`Add-CATemplate` takes the template name, not the display name. `Get-CATemplate` lists what the CA currently offers, so you can confirm.

Remove a template from a CA when it is no longer wanted:

```powershell
Remove-CATemplate -Name "HarborlineWeb"
```

This stops the CA from issuing it. Certificates already issued stay valid until they expire or are revoked.

### Common mistakes

- Trying to edit a built-in template instead of duplicating it.
- Creating the template but never issuing it from the CA, then wondering why nobody can see it.
- Using the display name where a command needs the template name.
- Giving **Domain Users** or **Authenticated Users** the **Enroll** right on a powerful template.

### Key ideas

- A template fixes the purpose, key size, lifetime, subject source and permitted requesters of a certificate.
- Duplicate a built-in template to change it, and use the space-free template name in commands.
- Read and Enroll allow a manual request. Autoenroll allows an automatic one.
- A template must be issued by a CA before anyone can request it.

### Key terms

- **Certificate template**: the rules for a type of certificate.
- **Template name**: the short, space-free identifier used by tools.
- **Enroll / Autoenroll**: the permissions to request a certificate, and to have it requested automatically.
- **Extension**: a certificate field that says what it may be used for.
- **`certtmpl.msc`**: the Certificate Templates console.

## Lesson 4: Enrollment and auto-enrollment

A template and a CA are only a promise: nothing happens until a computer asks for a certificate and installs it. **Enrollment** is that process of requesting a certificate and installing it together with its private key. You can do it by hand for one server, or let Group Policy do it for every computer in the domain. By the end of this lesson you will understand what happens during a request, how to enroll a web server step by step, and how to set up auto-enrollment so that certificates renew without anyone remembering.

### What happens during a request

Enrollment has a fixed shape. First, the requester creates a new key pair on its own machine. The private key stays there and is never sent anywhere. The requester then builds a request containing the public key and the details it wants in the certificate, such as the name. It sends this to the CA. The CA checks the request against the template and the requester's permissions, signs the certificate with its own private key, and returns it. The requester installs the certificate and links it to the private key it kept. That linking is why a certificate is useless on another machine unless the private key is moved too.

### Enrolling by hand

For a single server, three tools do the job. The **Certificates** console (`certlm.msc` for the computer, `certmgr.msc` for a user) has a wizard. The command-line tool `certreq` works from a script. PowerShell's `Get-Certificate` requests a certificate from an Enterprise CA in one line. Manual enrollment is the right way to handle a web server, because its name has to be typed by someone who knows what the site is called.

Web servers need one extra step: a list of the names the certificate must cover, which goes into the SAN field. Without it, a browser will reject the certificate with a name mismatch warning. For `certreq` you write the names in a small text file, called an INF file, and the tool reads it.

### Auto-enrollment

Hand enrollment does not scale, and worse, it does not renew. Certificates expire, and an expired certificate is one of the most common causes of an outage. **Auto-enrollment** has domain computers and users request and renew certificates by themselves, with no action by anyone. It needs three things in place: an Enterprise CA, a template that gives the group **Autoenroll** permission, and a Group Policy setting that turns it on.

The Group Policy setting is **Certificate Services Client - Auto-Enrollment**, under **Computer Configuration > Policies > Windows Settings > Security Settings > Public Key Policies**. Set it to **Enabled**, and tick the options to renew expired certificates and to update certificates that use templates. Computers pick the policy up at their next refresh and then request what they are entitled to. The refresh is the ordinary Group Policy cycle, so a new computer is covered within about ninety minutes, or at once after `gpupdate /force`. When a certificate approaches its renewal period, the client asks again by itself and replaces the old one, so a server's certificate can be renewed many times with nobody involved. That is the real benefit: you set it up once and stop thinking about expiry dates for computer certificates.

Auto-enrollment only works for templates that need no input from the person asking. A template where the subject is supplied in the request, such as Web Server, cannot be auto-enrolled, because nobody is there to type the name. Use templates that build the subject from Active Directory, like Computer, for this.

### After enrollment

Having a certificate in the store does not mean anything is using it. A certificate for a web server must be bound to the site in IIS (module 34) before browsers receive it. Other services have their own place to name the certificate they should use. If a request fails, check the CA's **Failed Requests** node in `certsrv.msc`, and the Application log on the client, which usually say whether the cause was permissions, a missing template or an unreachable CA. A request that does not appear on the CA at all points to the network or to the client not finding the CA, while one that appears under Failed Requests shows that the CA was reached and refused it, which narrows the search to the template and the permissions.

### In practice

Request a certificate with PowerShell, from the computer that needs it, for a template that builds its subject from Active Directory:

```powershell
Get-Certificate -Template "Machine" -CertStoreLocation Cert:\LocalMachine\My
```

`Machine` is the template name of the Computer template, and `Cert:\LocalMachine\My` is the computer's personal store, where the finished certificate is placed.

For a web server, write an INF file that lists the names, then run `certreq` in three steps:

```cmd
certreq -new intranet.inf intranet.req
certreq -submit -attrib "CertificateTemplate:HarborlineWeb" intranet.req intranet.cer
certreq -accept intranet.cer
```

`-new` creates the key pair and the request, `-submit` sends the request to the CA and saves the answer, and `-accept` installs the issued certificate and joins it to the private key. The CA may ask which CA to use, so pick `Harborline Root CA`.

To turn on auto-enrollment, edit a GPO linked to the domain or an OU, enable the policy above, then run `gpupdate /force` on a client. To trigger an attempt at once and see the result:

```cmd
certutil -pulse
```

```powershell
Get-ChildItem Cert:\LocalMachine\My | Format-Table Subject, NotAfter, Thumbprint
```

`certutil -pulse` starts an auto-enrollment cycle. The second command lists the certificates in the computer's store, with their expiry dates.

### Common mistakes

- Leaving off the SAN on a web server request, so the certificate is rejected for a name mismatch.
- Setting up auto-enrollment in Group Policy but forgetting the **Autoenroll** permission on the template, or the other way round.
- Expecting a request to succeed when the client cannot reach the CA, or when the template was not issued.
- Exporting the private key to move a certificate around, and leaving copies behind.

### Key ideas

- The requester makes the key pair and keeps the private key. The CA signs only the public half.
- Use the console, `certreq` or `Get-Certificate` for manual requests, and give web servers a SAN.
- Auto-enrollment needs an Enterprise CA, Autoenroll permission on the template and the Group Policy setting.
- Only templates that build their subject from Active Directory can be auto-enrolled.

### Key terms

- **Enrollment**: requesting, receiving and installing a certificate.
- **Auto-enrollment**: automatic enrollment and renewal through Group Policy and template permissions.
- **`certreq`**: the command-line tool for creating, submitting and accepting requests.
- **`Get-Certificate`**: the PowerShell cmdlet that requests a certificate from an Enterprise CA.
- **Certificate store**: where a computer or user keeps certificates (`Cert:\LocalMachine\My`).

## Lesson 5: Revocation

A certificate has an end date, but sometimes it has to stop being trusted sooner. The private key was stolen from a server. A server was retired and its name will be reused. A certificate was issued by mistake. Waiting for the date to pass would leave a trusted certificate in the hands of someone who should not have it. **Revocation** is how a CA announces that a certificate must no longer be trusted, and this lesson explains how clients find out, why the answer can be late, and how to run it.

In the diagram, a server gets its certificate from an issuing CA whose root stays offline, then a client checks the CRL or OCSP responder before it trusts the certificate.

{{visual:pki-issue-and-revoke}}

### How a CA announces revocation

Every certificate has a serial number that is unique among the certificates from that CA. To revoke one, the CA adds its serial number to a **certificate revocation list (CRL)**, a signed list that the CA publishes at regular intervals. A client that wants to be careful downloads the list and looks for the certificate's serial number. If it finds it, the certificate is rejected, whatever the dates say. Each entry carries a reason code, such as key compromise or cessation of operation.

By default, a Windows CA publishes a full CRL weekly and a **delta CRL** daily. The delta lists only the changes since the last full list, so clients download less. Revocation therefore does not take effect at once. If a key was stolen this morning, clients may keep trusting the certificate until the next publication, unless you publish a new CRL straight away.

### How clients know where to look

A client cannot guess where the list is kept, so each certificate carries the answer. The **CRL Distribution Point (CDP)** extension holds one or more addresses where the list can be fetched. The **Authority Information Access (AIA)** extension tells clients where to fetch the issuing CA's own certificate, which they need to build the chain. A CA may also run an **OCSP** responder, a service that answers the question "is this one certificate revoked?" without sending the whole list, which suits clients that check often.

### The location must be reachable

The CDP is a promise that the list can be found by every client that checks. Clients on the domain network can usually fetch it from Active Directory over LDAP, but a laptop at a coffee shop or a device outside the domain cannot, so you need an HTTP address on a web server that those clients can reach. If the list cannot be fetched or has expired, many applications treat the certificate as invalid, and a working service can suddenly stop. Test the locations from a client rather than assuming they work.

### Revocation is permanent, mostly

A revoked certificate stays revoked. A certificate can be placed on hold, which can later be released, but few organisations use it. The reason is practical: a client that has cached the list cannot tell a hold from a permanent revocation until it fetches the next one, so a temporary hold produces confusing, uneven behaviour across your computers. If you are not sure whether a certificate is compromised, it is almost always simpler to revoke it and issue a new one, since issuing is cheap and automatic when templates and auto-enrollment are in place. If a CA's own key is compromised, every certificate it ever issued is at risk, which is why the CA key is protected so carefully and why lesson 6 keeps the root offline.

### Revocation in practice: a worked example

Suppose a contractor's laptop, which held the certificate for `intranet.harborline.local` together with its private key, is stolen on Tuesday afternoon. The thief could in principle stand up a fake intranet server that browsers still trust. You act as follows. You find the certificate under **Issued Certificates**, note its serial number and subject, and revoke it with the reason key compromise. You publish a new CRL at once. You issue a replacement certificate for the real server, with a new key pair, and bind it in place of the old one. Finally, you check from a client that the revoked certificate now fails validation. Notice what you could not do: you cannot recall the certificate from the stolen laptop. Revocation only works because clients check the list, which is why the list's availability matters so much.

Remember also that a CRL grows with every revocation and is downloaded by clients, so very large lists slow things down. Expired certificates drop off the list, so a healthy PKI keeps the lists to a manageable size without effort.

### In practice

To revoke from the console, open `certsrv.msc`, select **Issued Certificates**, right-click the certificate, choose **All Tasks** then **Revoke Certificate**, and pick a reason. Check the serial number and the subject before you confirm, since you cannot undo it.

Or revoke from the command line using the serial number:

```cmd
certutil -revoke <serial number> 1
```

The `1` is the reason code for key compromise. Without a code, the reason is "unspecified".

Publish a new CRL straight away, so clients do not wait for the schedule:

```cmd
certutil -crl
```

Then see where clients will look and check that each location works:

```cmd
certutil -verify -urlfetch intranet.cer
```

This tries every CDP and AIA address in the certificate and reports which succeed. You can review and change the locations on the **Extensions** tab of the CA's properties. After a change, publish a new CRL and reissue any certificates that need the new location, because the old addresses are written into the certificates already issued. The CA publishes CRL files to its `CertEnroll` folder, and a web server that clients can reach must serve them.

### Common mistakes

- Revoking a certificate and assuming clients see it immediately.
- Never testing the CDP from a client, so the first revocation check fails in production.
- Letting the CRL expire, because nobody noticed the CA service stopped publishing.
- Revoking the wrong certificate. Check the serial number and subject before you click.

### Key ideas

- Revoking adds a certificate's serial number to a signed CRL that the CA publishes on a schedule.
- Clients find the list through the CDP extension, and the issuer through AIA. OCSP answers one certificate at a time.
- Publish a new CRL when revocation is urgent, because the default is weekly with daily deltas.
- The CDP must be reachable from every client that checks it, or certificates may be rejected.

### Key terms

- **Revocation**: cancelling trust in a certificate before it expires.
- **CRL / delta CRL**: the published list of revoked certificates, and its small update.
- **CDP**: CRL Distribution Point, the place clients fetch the list.
- **AIA**: Authority Information Access, where clients find the issuer's certificate.
- **OCSP**: a service that answers whether one certificate is revoked.

## Lesson 6: Two-tier PKI design and certificate monitoring

Lessons 2 to 5 built a single enterprise CA. That is fine for a lab, but it puts the most valuable key in the company on a server that is joined to the domain and online all day. A **two-tier PKI** splits the job: a root CA that is kept offline and almost never used, and one or more issuing CAs that do the daily work. Once the hierarchy exists, you also have to watch it, because an expired CA certificate or CRL breaks everything beneath it. By the end of this lesson you will know why the two tiers exist, how they depend on each other, and what to monitor.

### Why split the root from the issuing CA

Picture the single-CA design under attack. An intruder who takes over the CA server can read the private key and issue certificates in the company's name for as long as the CA is trusted. The only recovery is to throw away the whole PKI and rebuild it, then touch every computer. A two-tier design limits this. The **root CA** signs only the certificates of the **subordinate (issuing) CAs** and nothing else. The issuing CAs sign the certificates for users, computers and services.

The root is usually a **standalone CA**, not joined to the domain, and it is **turned off or disconnected** between uses. Nobody can attack a machine that is powered off. If an issuing CA is compromised, you use the root to revoke its certificate, build a new issuing CA and carry on, and the rest of the trust structure survives. The issuing CA is normally an **enterprise CA**, so it works with Active Directory, templates and auto-enrollment, as lessons 3 and 4 described.

### Validity periods must nest

A certificate cannot outlive the one that signed it, since once the issuer's certificate expires, the chain breaks. So lifetimes shrink as you go down. The root certificate lasts longest, often 10 to 20 years. Each issuing CA's certificate is shorter, often 5 to 10 years. The certificates that the issuing CA hands out are shorter again, typically one to two years for servers. Plan the renewal of the CAs well ahead of expiry, because replacing a CA is a project, not a click. A sensible habit is to start renewing an issuing CA when half of its life has passed, so that the new certificate is in place long before the old one is at risk.

### The offline root and its CRL

An offline root cannot publish revocation data by itself, since it is switched off. The solution is to give its CRL a long validity, for example six months to a year, and then put a reminder in the calendar. Before the old CRL expires, power the root on, publish a new CRL, and copy it to the distribution points. If you forget, the CRL goes stale, and every chain that includes that root fails revocation checking, usually all at once and often late on a Friday. Treat it as scheduled maintenance, with a name next to it, and a second person who knows where the root's media are kept and how to start it.

Clients also have to trust the root in the first place. Publish the root certificate and its CRL to Active Directory so domain members receive them automatically, and to an HTTP location for devices outside the domain.

### What to monitor

Most PKI outages are an expiry that nobody saw coming. Several things have an end date: the root CA certificate, each issuing CA certificate, the CRLs, and every certificate that has been issued. Monitoring therefore means watching expiry dates, the freshness of each CRL, whether the CDP and AIA locations still answer, and the health of the CA service. The Enterprise PKI snap-in shows most of this in one place, and a small script can list expiring certificates on servers.

### Backups and recovery

Back up each CA's database and private key. Without a backup, a lost CA cannot be restored to issue under the same name, and a destroyed disk means starting again. Keep backups and the root's media away from the CA server, since an attacker or a fire that reaches one should not reach both. Practise a restore on a spare machine at least once, because a backup you have never restored is only a hope. During the practice, write down every step and every password you needed, because the person who restores the CA in a real emergency may not be the person who installed it.

### In practice

Publish the offline root's certificate and CRL into Active Directory from a domain-joined machine, after copying the files across on removable media (adapt the file names to your own):

```cmd
certutil -dspublish -f RootCA.crt RootCA
certutil -dspublish -f RootCA.crl
```

`-dspublish` writes the file into Active Directory so that domain members find it. On the offline root, publish a new CRL when it is due:

```cmd
certutil -crl
```

To check the whole PKI at once, open the **Enterprise PKI** snap-in (`pkiview.msc`, part of the AD CS management tools). It shows each CA, its certificate and whether its CDP and AIA locations are reachable, with a status for each. To check the locations a certificate points to:

```cmd
certutil -verify -urlfetch intranet.cer
```

Find certificates on a server that expire within 30 days:

```powershell
Get-ChildItem Cert:\LocalMachine\My |
  Where-Object NotAfter -lt (Get-Date).AddDays(30) |
  Select-Object Subject, NotAfter, Thumbprint
```

Back up a CA, including its private key, to a folder:

```powershell
Backup-CARoleService -Path C:\CABackup -Password (Read-Host -AsSecureString "Backup password")
```

You are asked for a password that protects the key in the backup. Store the backup away from the CA and test a restore.

### Common mistakes

- Building a single online root CA because it is quicker, then having no way to recover from a key compromise.
- Joining the offline root to the domain, or leaving it powered on and on the network.
- Setting a short root CRL validity, then forgetting to power the root on before it expires, so every certificate chain starts failing at once.
- Publishing the root certificate to the CA only, not to Active Directory or an HTTP location.
- Not alerting on expiry dates. The CA certificate, the web server certificates and the CRL all have one.
- Taking a backup of the CA database but not the private key.

### Key ideas

- A two-tier PKI keeps the root offline and lets online issuing CAs do the daily work, so a compromised issuing CA can be replaced.
- Lifetimes nest: the root is longest, the issuing CA shorter, issued certificates shortest.
- An offline root needs a long CRL validity and a scheduled reminder to publish a new one.
- Monitor expiry, CRL freshness and the reachability of CDP and AIA, and back up each CA's database and key.

### Key terms

- **Two-tier PKI**: a hierarchy with an offline root CA and one or more online issuing CAs.
- **Offline root CA**: a standalone root kept powered off and disconnected except for rare signing tasks.
- **Subordinate (issuing) CA**: a CA whose certificate is signed by the root and which issues certificates to users, devices and services.
- **Standalone CA**: a CA that does not use Active Directory or templates.
- **PKIView (Enterprise PKI)**: the console that shows the health of each CA and its revocation locations.
