# Module 60: Encryption and Key Management

Encryption turns readable data into unreadable data that only someone holding the right key can reverse. The maths is rarely the weak point. Keys that are lost, shared, left in code or never rotated are. This module covers where encryption applies, how to encrypt disks, databases and files, how keys live and die, key management services and hardware security modules, and certificate management. It builds on the cryptography basics in module 5. Examples use invented names and documentation addresses and domains (192.0.2.0/24, example.com), and the defensive view only.

## Lesson 1: Where encryption applies: at rest, in transit and in use

Imagine a small clinic, Northwind Clinic, that keeps patient records in a database, lets staff read them on laptops, and exposes a booking website at www.example.com. Someone asks the security team, "Is our data encrypted?" That question has no single answer, because the same record is protected, or not, in different ways depending on whether it is sitting still, travelling or being worked on. This lesson gives you the three states of data, shows which control covers each, and teaches you to say honestly what encryption does and does not defend against. By the end you should be able to draw a protection map for a system and spot the gaps in it.

### Three states, three sets of risks

Data that is **at rest** is stored: on a laptop disk, in a database file, in a backup, on a USB stick or in a cloud storage bucket. The risk here is someone getting the storage itself. A laptop is left on a train, a decommissioned server disk is sold on, a backup tape goes missing, or a person with access to the storage layer copies the raw files. If the data is encrypted, the thief holds a pile of unreadable bytes.

Data that is **in transit** moves between two points across a network: a patient submitting a booking form, a laptop talking to the database, one server calling another. The risk is that someone on the path, such as a person on the same café Wi-Fi or a compromised router, reads or alters the traffic as it passes. Transport protections wrap the traffic so the people in the middle see only scrambled data. **TLS** (Transport Layer Security) does this for web, email and API traffic. **SSH** does it for remote administration. VPN technologies such as IPsec and WireGuard protect whole links between sites or from a remote worker (module 4 covered the networking side).

Data that is **in use** is being processed: the database engine has loaded a record into memory to answer a query, or a spreadsheet is open on a screen. At that moment the computer has to work with the real values, so ordinary encryption cannot cover it. Special hardware features, known as confidential computing or secure enclaves, can keep memory encrypted even from the operating system, but they are specialised and you will meet them less often than the first two states.

### What encryption protects and what it does not

Encryption provides **confidentiality**: people without the key cannot read the data. Some modes also provide **integrity**, meaning tampering is detected. These are called authenticated encryption, and AES-GCM is the common example (module 5 explained how symmetric encryption works). Encryption does not provide availability. If the key is lost, the data is lost as surely as if it had been deleted, and Lesson 3 returns to that.

The most important limit is this: encryption protects data from people who do not hold a key, but the system holds the key on behalf of legitimate users. When a receptionist signs in and opens a record, the software decrypts it for her. If an attacker steals her password and signs in as her, the software decrypts it for the attacker too. So "encrypted at rest" defends against a stolen disk, not against stolen credentials. Defenders who forget this give the business false comfort. Encryption is one layer next to strong sign-in (module 6), least privilege and monitoring.

### Walking the Northwind map

Follow one booking through the clinic. The patient types details into a form at www.example.com. The browser and the web server set up a TLS connection first, so the form travels encrypted (that is in transit). The web server passes the details to an application server, and the application saves them in the database. That internal hop also needs TLS, a point teams often skip because they trust their own network, but an attacker who gets one foothold inside it can then listen to everything on it. The database writes to disk, where the files should be encrypted (at rest). Nightly, a backup copies those files to another location, which needs the same protection, because a backup holds all the data in one convenient package. Finally, when a receptionist opens the record, it is decrypted into memory (in use) and displayed.

For each hop you can now ask three questions: who could read the data here, which control stops them, and who holds the key. Writing the answers in a simple table for each system is the most useful output of this lesson. Gaps tend to appear at the edges: exports sent by email, logs that capture request bodies, test copies of the database on a developer's laptop, and old backups.

### Deciding what to encrypt, and with which settings

Use the data classification from module 59 to decide. Data labelled Restricted or Confidential should be encrypted in every state. Many organisations simply encrypt everything, because one rule is easier to run and to audit than a rule per dataset, and modern hardware makes the cost small.

For transit, allow TLS 1.2 and TLS 1.3 and switch off SSL and TLS 1.0 and 1.1, which have known weaknesses. For storage, use well-reviewed algorithms such as AES, not home-made schemes. The next lessons show how each state is protected in practice.

### In practice

Build a protection map for each system: where the data sits, how it travels, who can read it in each place, and which control covers each state. Review it when the system changes.

You can also check what a server really offers instead of trusting a diagram. The command below, run only against systems you are authorised to test, opens a connection to a web server and insists on TLS 1.3. If the server supports it, the output includes the negotiated protocol and the certificate. If the server refuses, you see a handshake failure, which tells you TLS 1.3 is not enabled:

```bash
openssl s_client -connect www.example.com:443 -tls1_3 </dev/null
```

`s_client` is OpenSSL's test client, `-connect` names the host and port, `-tls1_3` limits the connection to that version, and `</dev/null` closes the input so the command ends instead of waiting for typing. Repeating it with `-tls1_2`, and with `-tls1_1` (which should fail), shows you the range the server accepts.

### Common mistakes

- Believing "encrypted at rest" means "safe from hackers". A logged-in attacker sees plain data.
- Encrypting the database but not its backups, logs or exports.
- Leaving internal traffic unencrypted because "the network is trusted".

### Key ideas

- Data is at rest, in transit or in use, and each state has its own risks and controls.
- Encryption protects against people without the key. It does not stop a user, or an attacker using that user's login, whom the system decrypts for.
- Encryption protects confidentiality, and authenticated modes also protect integrity. A lost key means lost data.
- Use TLS 1.2 or 1.3 in transit, and decide what to encrypt from the classification.

### Key terms

- **Data at rest / in transit / in use**: the three states of data.
- **TLS**: the protocol that encrypts most network traffic.
- **Authenticated encryption**: encryption that also detects tampering.
- **Key**: the secret value that controls encryption and decryption.

## Lesson 2: Disk, database and file encryption

Northwind Clinic has decided to encrypt data at rest. The next question is where in the stack to do it, because encryption can be applied to a whole disk, to a database, to a single file or even to a single field, and each layer defends against a different situation. Choosing the wrong layer is how teams end up with a "fully encrypted" system that leaks anyway. This lesson explains the four common layers, what each one stops and what it leaves open, and how to check that it is turned on and recoverable.

### The layer decides the protection

Think of the layers as nested boxes around the data. The outer box is the disk, then the database or file system, then single files, then individual fields. Encryption at an outer layer protects against attackers who only reach the outside, such as someone holding a stolen disk. The deeper the layer, the fewer people and programs ever see the plain data, but the more work it takes to build into applications. Match the layer to the realistic threat: a laptop that travels needs the outer box, while a field that even administrators must not read needs the inner one.

### Full-disk encryption

**Full-disk encryption (FDE)** encrypts every block of a drive or volume as it is written and decrypts it as it is read, below the file system, so applications notice nothing. Windows has BitLocker, Linux has LUKS (Linux Unified Key Setup) and macOS has FileVault. A Windows laptop usually keeps the encryption key sealed in its TPM chip (a small security chip on the motherboard), and releases it only when the boot process looks untouched and, optionally, the user has entered a PIN.

FDE answers one threat well: the device is powered off, lost or stolen, or a disk is removed and read elsewhere. The thief sees noise. Once the owner has signed in, though, the disk is unlocked and readable by any program running as that user, including malware. So FDE is the right control for laptops, phones and removable drives, and it is a weak one against a remote attacker who is already inside a running system.

BitLocker also produces a **recovery key**, a long number that unlocks the volume if the TPM check fails after a hardware change or a firmware update. This key matters as much as the encryption. Many organisations store recovery keys in Active Directory or Microsoft Entra ID so the help desk can supply one after verifying the user. A recovery key saved only on the laptop it unlocks is useless exactly when it is needed.

### Database encryption

A database server holds the clinic's most valuable data, and disk encryption on the server only helps if the whole server is stolen. **Transparent data encryption (TDE)**, offered by SQL Server and other database products, encrypts the database's data and log files as they are written to disk and decrypts them as pages are read into memory, so applications need no change. In SQL Server a database encryption key (DEK), an AES key stored in the database, does the work. That key is protected by a certificate kept in the `master` database, which is in turn protected by a master key. Backups of a TDE database are encrypted as well.

That last point has a sharp edge. To restore a TDE backup on another server you must have the certificate and its private key. Microsoft's documentation warns that losing them means losing the data, and SQL Server even raises a warning if you have not backed the certificate up. Back up the certificate and private key as soon as TDE is enabled, store them apart from the database backups, and test a restore on a spare server.

TDE protects the files at rest. It does not hide data from anyone who can query the database, including database administrators, because the engine decrypts for every authorised query. For fields that even administrators should not read, such as card numbers or national ID numbers, use **column-level** or application-level encryption, where the application or the client driver encrypts the value before it reaches the database. SQL Server's Always Encrypted feature is an example. The price is that the database can no longer search or sort those fields freely, so apply it only to the fields that need it.

### File and folder encryption

Some data leaves the systems that protect it: a report emailed to an accountant, an archive copied to a partner. Disk and database encryption cannot follow it. **File-level encryption**, an encrypted archive, or a sensitivity label that applies encryption (module 59) travels with the file and still protects it on someone else's disk. Because access then depends on the key or password, choose a strong passphrase and send it by a different channel from the file, for example a phone call rather than the same email. Agree beforehand who is allowed to open it, and prefer labels or tools that tie access to named accounts over a password everybody knows.

### Cloud storage

Cloud providers normally encrypt stored data by default, using keys they manage. That is a useful baseline and removes a whole class of mistakes, but it is not the same as control. Lesson 4 explains how to choose customer-managed keys when you need your own rotation, audit trail and ability to switch a key off. Check the default rather than assuming it: confirm in the provider's settings that each storage account, bucket or disk shows encryption enabled, and remember that default encryption protects against someone reading the provider's physical disks, not against a user or application that has been granted access to the storage.

### Algorithms

For data at rest use **AES** with 128-bit or 256-bit keys, usually in an authenticated mode, as module 5 described. Avoid DES, 3DES for new designs, and RC4. Never invent your own scheme. Follow current guidance from NIST and your vendor's documentation, and remember that choosing a good algorithm matters far less than managing the keys, which is the subject of the rest of the module. When a vendor's product offers a choice, pick the strongest default it supports, and note in your records which algorithm and key size each system uses so a later weakness can be tracked down quickly.

### In practice

Check that BitLocker is on and what protects it. In an elevated PowerShell window, `Get-BitLockerVolume` lists each volume, and the properties to read are `VolumeStatus` (`FullyEncrypted` is what you want), `ProtectionStatus` (`On`) and `KeyProtector` (typically `Tpm` plus `RecoveryPassword`). The older tool `manage-bde` reports similar facts:

```powershell
Get-BitLockerVolume
manage-bde -status C:
```

On Linux, `lsblk -f` lists devices and their file system type, and a type of `crypto_LUKS` marks an encrypted container managed with `cryptsetup`. On a database server, ask the database administrator which databases have TDE enabled, and confirm the certificate backup exists and the last restore test date.

Always test a restore. An encrypted backup that nobody can decrypt is no backup at all (module 65).

### Common mistakes

- Encrypting a laptop but saving the recovery key only on that laptop.
- Assuming TDE hides data from database administrators. It does not.
- Using a weak password to protect an encrypted archive, which makes the encryption irrelevant.

### Key ideas

- The layer decides the protection: disk encryption covers stolen devices, database encryption covers stolen files and backups, file encryption covers data that travels, and column-level encryption limits even administrators.
- Once a user signs in, FDE and TDE both present plain data to that user.
- Recovery keys and TDE certificates must be backed up apart from the data, and restores tested.
- Use AES, not old or home-made algorithms.

### Key terms

- **Full-disk encryption**: encrypting a whole drive or volume.
- **TDE**: database encryption of files on disk, transparent to the application.
- **Recovery key**: a backup key that unlocks an encrypted volume.
- **AES**: the standard symmetric encryption algorithm.

## Lesson 3: Key lifecycle: generate, store, rotate, retire

Every system in Northwind Clinic's map now depends on a handful of keys. If you look after the keys badly, the encryption is decoration. A key that sits in a code repository protects nothing, a key nobody backed up turns a hardware failure into permanent data loss, and a key used for ten years lets an old leak keep working. This lesson follows a key through its whole life, from creation to destruction, and gives you the rules that apply at each stage.

### Why the key matters more than the algorithm

Modern algorithms such as AES are public and well tested. Security rests on the secrecy of the key alone. This is why attackers rarely try to break the maths. They look for the key where people leave it: in a config file, a script, a shared drive, an email or a developer's laptop. Key management is the discipline of making sure a key exists only where it must, is available to the right programs and people, and is replaced before it becomes a liability.

### Generate

A key must be unpredictable. Generate it with a cryptographically secure random number source, which operating systems and crypto libraries provide, and never derive it from a typed phrase, a date or a formula. A key made from "Northwind2026" can be guessed in seconds. Use mature tools and libraries rather than writing your own code, and generate keys in the place where they will be protected, such as inside a key management service (Lesson 4), so the plain key never travels.

### Store

Keep keys apart from the data they protect. If an encrypted backup and its key sit in the same folder, whoever takes one takes both. A key committed to a Git repository is exposed to everyone with access to the repository, and removing it later does not remove it from the history (module 54 covers secrets in code). Store keys in a purpose-built service or device, not in spreadsheets, chat messages or documents. If a key must exist as a file for a short time, restrict who can read that file, and delete it once the key has been loaded into its protected home.

### Use with least privilege

Only the programs and people that must decrypt data should be allowed to ask for the key, which is least privilege again (module 6). The booking website needs to encrypt new records but may not need to read old ones. Every use of a key should leave a log entry, so that unusual activity, such as a service suddenly decrypting thousands of records at 3 a.m., can be noticed (module 30). Review who holds permission from time to time, because access granted for a project tends to outlive it.

### Rotate

**Key rotation** means replacing a key with a new one. There are two reasons. A key that has been used for a very long time protects more data, so a leak is worse, and a regular schedule limits the damage. And if a key may have been exposed, you need to be able to replace it quickly and without panic. Teams that have never rotated a key often discover during an incident that the application breaks when the key changes. Practise rotation while nothing is wrong.

Most systems make rotation cheap by using **envelope encryption**. Instead of encrypting a large amount of data directly with one master key, the system generates a separate data key for each object or database, encrypts the data with that data key, and then encrypts the data key with a master key (also called a key-encryption key). The encrypted data key is stored next to the data. To read the data, the system asks the master key to unwrap the data key. The benefit is that rotating the master key only requires re-wrapping the small data keys, not re-encrypting terabytes.

A caution from AWS's own documentation: rotating a KMS key's material does not re-encrypt data already protected, and rotation does not help if a data key itself was stolen. AWS KMS enables automatic rotation for customer-managed keys on request, with a default period of 365 days, and keeps the older key material so that existing data can still be decrypted. Rotation is a hygiene control, not a cure for exposure. After a real compromise you must also work out which data the key protected and re-encrypt it (module 66).

### Back up

Because losing the only copy of a key destroys the data it protects, keys need secure backups. This sets two needs against each other: enough copies that no single failure loses the key, but few enough that the secret is hard to steal. Typical answers are an export into a hardware module, or split custody, where two administrators each hold part of a recovery secret. A copy held for recovery is called **key escrow**. Test the recovery path as you would a data backup: a sealed envelope nobody can open is no better than no copy.

### Retire and destroy

When no live data needs a key any more, move it to a retired state in which it may only decrypt, and later destroy it. Destroying a key is the strongest way to delete data: if every copy of the key is gone, the encrypted data is permanently unreadable, an approach called **crypto-shredding** or cryptographic erase (module 59). It also means destruction is irreversible, so check that nothing still needs the key and use waiting periods where the platform offers them.

NIST Special Publication 800-57 is the standard reference on all these stages and is worth reading when you write policy.

### In practice

Write a one-page key policy for each important key. It should say who owns it, what it is for, the algorithm, the rotation period, who may use it, where it is backed up, and how it will be revoked or replaced in an emergency. When a key is compromised, rotate it at once, then work out what it protected and what must be re-encrypted or reported.

### Common mistakes

- Never rotating "because it might break something". Test rotation in advance so it is routine.
- One key shared by every system.
- Keeping keys in spreadsheets or chat messages.

### Key ideas

- Security depends on the key, so generate it randomly, store it away from the data and limit who can use it.
- Rotate on a schedule and after exposure. Envelope encryption makes rotation affordable.
- Rotation does not fix a leaked data key or re-encrypt old data by itself.
- Back up keys carefully, then retire and destroy them when finished.

### Key terms

- **Key rotation**: replacing a key with a new one on a schedule or after exposure.
- **Envelope encryption**: encrypting data with a data key and the data key with a master key.
- **Key escrow**: a controlled backup copy of a key held for recovery.
- **Crypto-shredding**: destroying a key to make its data unrecoverable.

## Lesson 4: Key management services and HSMs

Following Lesson 3 by hand across dozens of systems is unrealistic: someone forgets a rotation, a key lands in a script, nobody can say who used a key last month. Organisations therefore move key handling into dedicated services and devices that do the generating, storing, rotating and logging for them. This lesson explains the two kinds, a key management service and a hardware security module, how cloud providers combine them, and how to choose between them for Northwind Clinic.

### What a key management service does

A **key management service (KMS)** is a service whose job is to create keys, keep them safe, enforce who may use them and record every request. Examples are AWS Key Management Service, Azure Key Vault and Google Cloud KMS. The crucial design idea is that the master key never leaves the service. An application does not fetch the key and encrypt locally. It sends the service the data key it wants wrapped or unwrapped, the service checks the caller's permissions, performs the operation inside and returns the result. That is how the envelope encryption of Lesson 3 is normally carried out.

This design solves several problems at once. Keys are no longer in code or config files. Permissions are set in one place using the cloud platform's identities. Every use appears in an audit log. And rotation becomes a setting: with AWS KMS you turn on automatic rotation for a customer-managed key and the service creates new key material on schedule while keeping the old material to decrypt existing data, so applications need no change.

### What a hardware security module adds

A **hardware security module (HSM)** is a tamper-resistant device built to generate and hold keys and to perform cryptographic operations inside itself. Keys cannot be exported in the clear, and physical tampering is designed to destroy them. HSMs are usually certified against **FIPS 140**, a US government standard for cryptographic modules, now in its third version (FIPS 140-3), with security levels from 1 to 4. They sit behind certificate authorities, payment systems and any case where a regulation or contract requires proven hardware protection.

You rarely need to buy and run one yourself. Cloud providers offer HSM-backed services, and many KMS products use HSMs underneath. As an example, Microsoft's documentation describes software-protected keys in an Azure Key Vault as validated to FIPS 140-2 Level 1, and the Premium tier as offering HSM-protected keys, validated to FIPS 140-2 Level 2 on its first HSM platform and FIPS 140-3 Level 3 on its newer one. Dedicated managed HSM offerings exist for customers who want a device or cluster just for them.

### Who controls the key

For cloud data the practical question is who holds control of the key. There are three common arrangements.

| Arrangement | Who manages the key | When it fits |
| --- | --- | --- |
| Provider-managed | The cloud provider, automatically | Low-risk data; the default and no work for you |
| Customer-managed key | You, inside the provider's KMS | Restricted data where you need your own rotation schedule, audit trail and the ability to disable the key |
| Bring your own key | You, generated or held outside the provider | Specific legal or contract demands, at the price of more responsibility |

More control gives more assurance and more ways to hurt yourself. If you delete a customer-managed key, the provider cannot recover your data. That is why platforms add safety nets, such as mandatory waiting periods before deletion, and why you should never turn those off. Before choosing any of the three, decide who in the organisation will be on call for key problems, because a customer-managed key that nobody owns is the usual way this arrangement fails: it gets disabled in a clean-up, the dependent services stop, and no one remembers what the key was for.

### Protecting the key service itself

A KMS holds the keys to everything, so it is a prime target and its access is privileged access. Separate the people who administer the service (create, delete and configure keys) from the applications that use keys (encrypt and decrypt). Require multi-factor authentication for administrators and manage their elevated access with the controls in module 57. Avoid wildcard permissions such as "any principal may use any key". Turn on logging and send it to central monitoring, and alert on risky events: a key scheduled for deletion, a key disabled, a policy changed, or a burst of decrypt calls (module 62 covers cloud monitoring).

Secrets such as database passwords and API tokens follow the same ideas, and secrets managers store them in a similar way (module 54). Azure Key Vault, for example, stores keys, secrets and certificates together.

### Choosing for Northwind

A simple rule works for most small organisations. Use provider-managed keys for low-risk data. Move to customer-managed keys in the provider's KMS for Restricted data, such as the patient database and its backups, where you want your own rotation and a clear audit trail. Consider an HSM-backed option only where a regulation, customer contract or risk assessment asks for it. Choosing an HSM to solve a problem a KMS already solves adds cost and operational work with no extra safety.

### In practice

Review key policies. Look for statements that allow every principal or every key, administrators who can both manage and use keys, and keys without rotation. Check that key use is logged and that those logs reach your central monitoring (module 30). When a developer asks for "the encryption key" for their application, the right answer is almost never to send them a key: it is to give their application's identity permission to call the key service.

### Common mistakes

- Giving every administrator full access to the key service.
- Disabling key deletion protection or waiting periods.
- Choosing an HSM for a problem a KMS solves, adding cost without benefit.

### Key ideas

- A KMS creates, stores, rotates and audits keys, and the master key never leaves it.
- An HSM is tamper-resistant hardware that performs cryptographic operations internally, often validated to FIPS 140.
- Choose provider-managed, customer-managed or bring-your-own keys according to the risk, remembering that more control means more responsibility.
- Treat key service administration as privileged access, and monitor it.

### Key terms

- **KMS**: a service that manages keys and their use.
- **HSM**: a tamper-resistant hardware device that stores keys and does crypto operations.
- **Customer-managed key**: a key you control in the provider's KMS.
- **FIPS 140**: the US standard for validating cryptographic modules.

## Lesson 5: Certificate management and expiry

At 08:00 on a Monday, Northwind Clinic's booking site shows every patient a full-page browser warning: "Your connection is not private". Nothing was attacked. A certificate expired over the weekend and nobody was told. Certificates are the keys that keep TLS working, and they come with a built-in deadline, so they cause more outages than almost any other cryptographic object. This lesson explains what a certificate contains, how trust is decided, why lifetimes are getting shorter, and how to run certificates so nothing expires by surprise.

### What a certificate is

Module 5 explained that a digital certificate ties a public key to a name. An X.509 certificate, the format used for TLS, contains the name or names it covers (such as www.example.com), the public key, a validity period with start and end dates, and the signature of the **certificate authority (CA)** that issued it. A browser or operating system holds a trust store, a list of CAs it trusts. When the server presents its certificate, the client checks that a trusted CA signed it (directly or through intermediate certificates), that the name matches, and that today's date is inside the validity period. If any check fails, the user sees a warning.

The matching **private key** stays on the server. Whoever holds it can impersonate the site, so it deserves the key handling of Lesson 3. Internal services often use certificates from a private CA, such as Active Directory Certificate Services, which devices in the organisation are configured to trust.

### Why certificates expire, and why that is accelerating

Expiry is deliberate. It limits how long a stolen or mistaken certificate is useful and forces regular re-checking. Public certificate lifetimes have been falling, and the rules are set by the CA/Browser Forum, the body of CAs and browser makers. Its Baseline Requirements limit the maximum validity of public TLS certificates to 200 days for those issued from 15 March 2026, 100 days from 15 March 2027 and 47 days from 15 March 2029. A certificate renewed by hand once a year will soon need renewing many times a year, which no one can sustain by calendar reminders.

The answer is automation. **ACME** (Automatic Certificate Management Environment) is a protocol in which software on the server proves it controls a domain and receives a certificate from the CA, then repeats the process before expiry. Let's Encrypt made it widely used, and many commercial CAs, web servers, load balancers and cloud services now support it. Cloud key services such as Azure Key Vault can also automate enrolment and renewal for certificates from supported public CAs.

### Know what you have

Automation covers only what you know about. Keep an **inventory** of every certificate: who owns it, the names it covers, the issuer, the expiry date, where it is installed and the key size. Include the ones nobody thinks about: device and appliance certificates, VPN gateways, internal services, certificates embedded in applications and those used for code signing. Unknown certificates are a leading cause of outages, because nobody is watching their dates. Scanning the network for certificates is a good way to find the ones that are not in the list.

### Protect the keys, replace what is exposed

Protect private keys the way you protect any other key. Limit who can read them, never email them, and generate a fresh key pair at each renewal where you can. If a private key may have been exposed, revoke the certificate and replace it. Revocation is announced through a **CRL** (certificate revocation list) or **OCSP** (Online Certificate Status Protocol), though clients vary in how strictly they check, which is another reason for short lifetimes.

Prefer modern settings: RSA with a 2048-bit key or longer, or ECDSA on the P-256 curve, with SHA-256 signatures. Be wary of wildcard certificates (covering `*.example.com`) copied across many servers, since one stolen key then lets an attacker impersonate any subdomain. Individual certificates limit the damage.

### How attackers use certificate weakness

Attackers benefit when certificate hygiene is poor. Frequent warnings teach users to click through, which is exactly what a person in the middle needs. A stolen private key, or a stolen CA or code-signing key, lets an attacker impersonate a service or sign malicious software that systems trust. A forgotten internal CA with weak controls can issue certificates for anything. Defenders therefore also watch **certificate transparency** logs, public records that CAs add every issued certificate to. Monitoring them for your own domains tells you quickly if anyone, including a criminal or a careless colleague, obtains a certificate for www.example.com that you did not request.

### In practice

You can read a certificate's owner, issuer and end date from the command line, against systems you are authorised to test:

```bash
openssl s_client -connect www.example.com:443 -servername www.example.com </dev/null 2>/dev/null | openssl x509 -noout -subject -issuer -enddate
```

The first `openssl` connects and prints the server's certificate. `-servername` sends the site name, which servers hosting many sites need to choose the right certificate. `2>/dev/null` hides connection chatter. The pipe passes the certificate to a second command, `openssl x509`, where `-noout` suppresses the encoded copy and `-subject -issuer -enddate` print who the certificate is for, who issued it and when it expires (the line starts `notAfter=`).

Alert at 30, 14 and 7 days before expiry, and send alerts to a shared team mailbox rather than one person, so a holiday does not cause an outage. Add certificate transparency monitoring, and make renewal automatic wherever you can.

### Common mistakes

- Tracking expiry dates in one person's calendar.
- Ignoring internal and device certificates until a service fails.
- Accepting self-signed certificates in production "to get it working".

### Key ideas

- A certificate binds a name to a public key, signed by a CA the client trusts, and is valid only for a set period.
- Public certificate lifetimes are shrinking, so renewal must be automated, for example with ACME.
- Keep an inventory so every certificate has an owner and an expiry alert.
- Protect private keys, revoke and replace when exposed, and monitor certificate transparency for your domains.

### Key terms

- **Certificate authority (CA)**: the organisation that signs certificates.
- **ACME**: the protocol for automatic certificate issuing and renewal.
- **CRL / OCSP**: ways to tell clients a certificate is revoked.
- **Certificate transparency**: public logs of issued certificates.
