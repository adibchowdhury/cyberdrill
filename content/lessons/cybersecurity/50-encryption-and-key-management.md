# Module 50: Encryption and Key Management

Encryption turns readable data into unreadable data that only someone holding the right key can reverse. The maths is rarely the weak point. Keys that are lost, shared, left in code or never rotated are. This module covers where encryption applies, how to encrypt disks, databases and files, how keys live and die, key management services and hardware security modules, and certificate management. It builds on the cryptography basics in module 5. Examples use invented names and documentation addresses and domains (192.0.2.0/24, example.com), and the defensive view only.

## Lesson 1: Where encryption applies: at rest, in transit and in use

Data exists in three states, and each needs its own protection.

### Key ideas
- **Data at rest** is stored: on disks, in databases, in backups, on laptops and USB drives. Encryption at rest protects against stolen devices, discarded disks and someone reading raw storage. It does not stop an attacker who signs in as a legitimate user, because the system decrypts for authorised sessions.
- **Data in transit** moves across a network. **TLS** protects web, email and API traffic; SSH protects remote administration; IPsec and WireGuard VPNs protect site and remote links (module 4). Use TLS 1.2 or 1.3 and retire SSL and TLS 1.0/1.1.
- **Data in use** is being processed in memory. It is normally unencrypted there. Confidential computing and hardware enclaves exist to protect it, but most junior work concerns the first two states.
- Encryption protects **confidentiality**, and some modes also protect **integrity** (authenticated encryption such as AES-GCM). It does not protect availability; a lost key means lost data.
- Decide what to encrypt using the classification from module 49. Restricted and Confidential data should be encrypted in all states; encrypting everything is simpler to run and to audit.

### In practice
- Build a simple map for each system: where the data sits, how it travels, who can read it and which control covers each state.
- Check what is actually in use. From a test machine you can see which protocol versions a server offers (only against systems you are authorised to test):

```bash
openssl s_client -connect www.example.com:443 -tls1_3 </dev/null
```

### Common mistakes
- Believing "encrypted at rest" means "safe from hackers". A logged-in attacker sees plain data.
- Encrypting the database but not its backups, logs or exports.
- Leaving internal traffic unencrypted because "the network is trusted".

### Key terms
- **Data at rest / in transit / in use**: the three states of data.
- **TLS**: the protocol that encrypts most network traffic.
- **Authenticated encryption**: encryption that also detects tampering.
- **Key**: the secret value that controls encryption and decryption.

## Lesson 2: Disk, database and file encryption

Encryption can be applied at several layers. The layer decides what it protects against.

### Key ideas
- **Full-disk encryption (FDE)** encrypts the whole volume. BitLocker on Windows and LUKS on Linux are common; macOS uses FileVault. It protects a powered-off, lost or stolen device. Once the user signs in, the disk is readable.
- **Database encryption**: SQL Server and others offer **transparent data encryption (TDE)**, which encrypts data files and backups on disk without changing the application. For stronger separation, **column-level** or application-level encryption protects specific fields, such as card numbers, even from administrators.
- **File and folder encryption**, and encrypted archives, protect individual items that travel, such as a report sent by email. Sensitivity labels (module 49) can apply it automatically.
- **Cloud storage** usually encrypts at rest by default with provider-managed keys. You may choose **customer-managed keys** to control rotation and access (lesson 4).
- Standard choices: **AES** with 128 or 256-bit keys for data; avoid home-made algorithms and old ones such as DES and RC4. Follow current guidance from NIST.

### In practice
- Turn on and verify BitLocker on a Windows laptop, and store the recovery key safely:

```powershell
Get-BitLockerVolume
manage-bde -status C:
```

- On Linux, LUKS volumes are managed with `cryptsetup`; `lsblk -f` shows which devices are of type `crypto_LUKS`.
- Test restores: an encrypted backup you cannot decrypt is no backup (module 54).

### Common mistakes
- Encrypting a laptop but saving the recovery key only on that laptop.
- Assuming TDE hides data from database administrators. It does not.
- Using a weak password to protect an encrypted archive, which makes the encryption irrelevant.

### Key terms
- **Full-disk encryption**: encrypting a whole drive or volume.
- **TDE**: database encryption of files on disk, transparent to the application.
- **Recovery key**: a backup key that unlocks an encrypted volume.
- **AES**: the standard symmetric encryption algorithm.

## Lesson 3: Key lifecycle: generate, store, rotate, retire

A key has a life: it is made, used, protected, replaced and finally destroyed. Weak handling at any step undoes the encryption.

### Key ideas
- **Generate** keys with a cryptographically secure random source, never from a typed phrase or a simple formula. Use well-tested tools and libraries.
- **Store** keys apart from the data they protect. A key saved next to the encrypted file, or committed to a code repository (module 46), gives no protection.
- **Distribute and use** keys with least privilege (module 6): only the services that need to decrypt may call for the key, and every use should be logged.
- **Rotate** keys on a schedule and after any suspected exposure. Rotation limits how much data one key protects and how long a stolen key is useful. Many systems use **envelope encryption**: a data key encrypts the data, and a master key encrypts the data key, so rotating the master key does not require re-encrypting all data.
- **Back up** keys securely, because losing the only key destroys the data. **Retire** old keys when no data needs them, and **destroy** them so that data encrypted with them is gone for good (cryptographic erase, module 49).
- NIST SP 800-57 is the standard reference for key management practice.

### In practice
- Write a one-page key policy: who owns each key, its purpose, algorithm, rotation period, who may use it, where it is backed up, and how it is revoked.
- Rotate a compromised key at once, then work out what it protected (module 55).

### Common mistakes
- Never rotating "because it might break something". Test rotation in advance so it is routine.
- One key shared by every system.
- Keeping keys in spreadsheets or chat messages.

### Key terms
- **Key rotation**: replacing a key with a new one on a schedule or after exposure.
- **Envelope encryption**: encrypting data with a data key and the data key with a master key.
- **Key escrow**: a controlled backup copy of a key held for recovery.
- **Crypto-shredding**: destroying a key to make its data unrecoverable.

## Lesson 4: Key management services and HSMs

Handling keys by hand does not scale. Dedicated services and devices do it safely.

### Key ideas
- A **key management service (KMS)** creates, stores, rotates and controls use of keys, and logs every request. Examples are AWS KMS, Azure Key Vault and Google Cloud KMS. Applications ask the service to encrypt or decrypt; the master key never leaves it.
- A **hardware security module (HSM)** is a tamper-resistant device that generates and holds keys and performs cryptographic operations inside. Keys cannot be exported in the clear. HSMs are often validated to **FIPS 140** (currently 140-3) and used for certificate authorities, payment systems and high-assurance needs.
- Cloud providers offer managed HSMs, and many KMS products are backed by HSMs. The question is who controls the key: the provider (**provider-managed**), you inside the provider's KMS (**customer-managed key**), or you outside it (**bring your own key**). More control means more responsibility.
- Access to keys is a privileged function. Separate the people who administer the key service from those who use keys, protect them with MFA and PAM (module 48), and alert on key deletion or policy changes (module 52).
- Secrets managers hold passwords and tokens in a similar way (module 46).

### In practice
- A simple choice rule: start with provider-managed keys for low-risk data; use customer-managed keys for Restricted data where you need your own rotation and audit; consider an HSM where a regulation or contract requires it.
- Review key policies for wildcard access, and check that key use is logged and collected centrally (module 28).

### Common mistakes
- Giving every administrator full access to the key service.
- Disabling key deletion protection or waiting periods.
- Choosing an HSM for a problem a KMS solves, adding cost without benefit.

### Key terms
- **KMS**: a service that manages keys and their use.
- **HSM**: a tamper-resistant hardware device that stores keys and does crypto operations.
- **Customer-managed key**: a key you control in the provider's KMS.
- **FIPS 140**: the US standard for validating cryptographic modules.

## Lesson 5: Certificate management and expiry

Certificates tie a public key to a name, so users and systems can trust a connection. An expired or unmanaged certificate causes outages and weakens security.

### Key ideas
- A **digital certificate** (X.509) contains a name, a public key, a validity period and a **certificate authority (CA)** signature. Clients trust the CAs in their trust store. Internal CAs, such as Active Directory Certificate Services, issue certificates for internal use.
- Certificates expire on purpose. Public certificate lifetimes have been shortening, and the industry has agreed further reductions, so manual renewal does not scale. **ACME** (used by Let's Encrypt) automates issuing and renewal.
- Keep an **inventory** of every certificate: owner, name, issuer, expiry date, where installed and key size. Unknown certificates are a common source of outages.
- Protect **private keys** like any key: restrict access, never email them, and generate a new key pair at renewal where possible. Revoke and replace a certificate whose private key may be exposed (CRL and OCSP are the revocation mechanisms).
- Prefer modern settings: RSA 2048-bit or larger, or ECDSA P-256, with SHA-256 signatures. Avoid wildcard certificates spread across many servers, which raises the damage of one stolen key.
- Attackers abuse weak certificate practice, for example by using expired-certificate warnings to teach users to click through, or by stealing a CA or code-signing key.

### In practice
- Check a certificate's dates and issuer from the command line (for systems you are authorised to test):

```bash
openssl s_client -connect www.example.com:443 -servername www.example.com </dev/null 2>/dev/null | openssl x509 -noout -subject -issuer -enddate
```

- Alert at 30, 14 and 7 days before expiry, and send alerts to a team mailbox, not one person.
- Add certificate transparency monitoring to learn when someone issues a certificate for your domain.

### Common mistakes
- Tracking expiry dates in one person's calendar.
- Ignoring internal and device certificates until a service fails.
- Accepting self-signed certificates in production "to get it working".

### Key terms
- **Certificate authority (CA)**: the organisation that signs certificates.
- **ACME**: the protocol for automatic certificate issuing and renewal.
- **CRL / OCSP**: ways to tell clients a certificate is revoked.
- **Certificate transparency**: public logs of issued certificates.
