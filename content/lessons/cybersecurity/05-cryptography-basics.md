# Module 5: Cryptography Basics

Cryptography is the maths behind most of the protections you will manage: HTTPS, VPNs, disk encryption, password storage and signed software. You do not need to design algorithms. You need to know what each tool guarantees, what it does not, and how to spot it being used badly. This module covers hashing, symmetric and asymmetric encryption, digital signatures, certificates and PKI, and TLS. Run every command on files and servers you own or are authorised to test. Example names use the reserved domain `example.com`, so none of them point at a real system.

## Lesson 1: Why cryptography matters to defenders

Cryptography turns the goals of the CIA triad into something you can enforce: encryption protects confidentiality, hashes and signatures protect integrity, and certificates help prove who you are talking to.

### Key ideas
- **Encryption** scrambles data with a **key** so only someone with the right key can read it. **Plaintext** is the readable data and **ciphertext** is the scrambled result.
- Four goals come up again and again. **Confidentiality**: only the right people can read the data. **Integrity**: the data has not been changed. **Authentication**: you know who sent it or who you are talking to. **Non-repudiation**: the sender cannot credibly deny sending it.
- Different tools give different goals. Encryption gives confidentiality. A hash detects changes. A digital signature gives integrity, authentication and non-repudiation. Encryption alone does not prove the data is unmodified or that it came from who you think.
- **Kerckhoffs's principle**: a system should stay secure even if everything about it except the key is public. Use well-reviewed, standard algorithms. Never invent your own, and be suspicious of any product that says its algorithm is secret.
- **Data at rest** (on a disk or in a database), **data in transit** (over a network) and **data in use** (in memory) need different protection. Disk encryption does nothing for data sent over Wi-Fi.
- Most real failures are not broken maths. They are lost or leaked keys, weak passwords, old protocol versions, expired certificates and encryption that was never turned on.

### In practice
- Check whether the C: drive of a Windows machine is encrypted with BitLocker (run in an elevated prompt):

```powershell
manage-bde -status C:
```

- On Linux, list block devices and look for a `crypt` type, which indicates LUKS encryption:

```bash
lsblk -o NAME,TYPE,MOUNTPOINT
```

- When you review a system, ask three questions for each piece of sensitive data: is it encrypted at rest, is it encrypted in transit, and who holds the keys?

### Common mistakes
- Saying "it is encrypted" as if that ends the discussion. Ask what is encrypted, with what, and where the key is kept.
- Treating encoding as encryption. Base64 changes how data looks and anyone can reverse it without a key.
- Storing the key next to the data it protects, such as in the same file share or code repository.

### Key terms
- **Plaintext / ciphertext**: the readable data and its encrypted form.
- **Key**: the secret value that controls encryption and decryption.
- **Non-repudiation**: evidence that stops a sender denying they sent something.
- **Data at rest / in transit**: stored data and data moving over a network.

## Lesson 2: Hashing and file integrity

A hash is a fingerprint of data. It lets you check that a file is unchanged without comparing every byte, and it is how systems store passwords without keeping the passwords themselves.

### Key ideas
- A **cryptographic hash function** takes input of any size and produces a fixed-size output called a **hash**, **digest** or **checksum**. SHA-256 always produces 256 bits, shown as 64 hexadecimal characters.
- Good hash functions are **deterministic** (same input, same output), **one-way** (you cannot work back from the hash to the input), and show an **avalanche effect**: changing one bit of input changes the output completely.
- A good hash also resists **collisions**, meaning it is infeasible to find two different inputs with the same hash. MD5 and SHA-1 have practical collision attacks, so do not use them where an attacker could benefit. Use the SHA-2 family (SHA-256, SHA-512) or SHA-3.
- To check a download, compute its hash and compare it with the value the publisher gives you. If they match, the file is unchanged. The published hash must come from a trustworthy channel: a hash on the same compromised page as the file proves nothing.
- A plain hash has no key, so anyone can recompute it. To prove who made something, you need a **MAC** (message authentication code such as **HMAC**, which mixes a secret key into the hash) or a digital signature.
- **Passwords** should never be stored as plain fast hashes. Attackers can test billions of guesses a second against those. Use a purpose-built, deliberately slow password hashing function such as Argon2id, scrypt or bcrypt (see the OWASP Password Storage Cheat Sheet), with a unique random **salt** per password. A salt is random data added before hashing so identical passwords give different hashes and precomputed tables stop working.

### In practice
- Compute a SHA-256 hash on Windows:

```powershell
Get-FileHash .\installer.exe -Algorithm SHA256
```

- On Linux:

```bash
sha256sum installer.exe
```

- Compare the result with the vendor's published value, and let the computer do the comparison, since a single changed character means the file is different:

```bash
echo "<published-hash>  installer.exe" | sha256sum --check
```

- A match tells you the file equals what the publisher hashed. It does not tell you the publisher is trustworthy. That needs a signature, covered in lesson 4.

### Common mistakes
- Using MD5 or SHA-1 for security decisions because older tools still show them.
- Trusting a hash that was published next to the file on the same page. An attacker who can change the file can change the hash.
- Hashing passwords with a plain fast hash and no salt.
- Calling a hash "encryption". Hashing cannot be reversed. Encryption can, with the key.

### Key terms
- **Hash (digest)**: the fixed-size fingerprint a hash function produces.
- **Collision**: two different inputs that give the same hash.
- **Salt**: random data added to a password before hashing.
- **HMAC**: a hash combined with a secret key to prove integrity and origin.

## Lesson 3: Symmetric and asymmetric encryption

There are two families of encryption. One uses a single shared key and is fast. The other uses a pair of keys and solves the problem of sharing a secret with someone you have never met. Real systems use both.

### Key ideas
- **Symmetric encryption** uses the same key to encrypt and decrypt. **AES** is the standard algorithm, with 128-, 192- or 256-bit keys. It is fast and suits large amounts of data such as disks, files and network traffic.
- The weakness of symmetric encryption is **key distribution**: both sides need the same secret, and you must get it to them safely.
- **Asymmetric (public-key) encryption** uses a **key pair**: a **public key** you can share with anyone and a **private key** you keep secret. Data encrypted with the public key can be decrypted only with the private key. Common algorithms are **RSA** and elliptic-curve cryptography (**ECC**).
- Asymmetric operations are much slower than symmetric ones, so they are used for small jobs: exchanging a key, or making a signature. Real protocols use a **hybrid** design: asymmetric methods agree on a fresh symmetric **session key**, and AES then protects the data.
- **Key exchange** (such as Diffie-Hellman) lets two parties agree on a shared secret over an open network. With ephemeral keys it gives **forward secrecy**: if a long-term key is stolen later, recorded past traffic still cannot be decrypted.
- The **mode** matters. AES in **GCM** mode is an authenticated mode that protects integrity as well as confidentiality. ECB mode leaks patterns in the data and should not be used.
- Longer keys are not a substitute for good key management. NIST publishes current guidance on algorithms and key sizes in SP 800-57 and related documents.

### In practice
- Encrypt and decrypt a practice file with a password using OpenSSL in your lab:

```bash
openssl enc -aes-256-cbc -pbkdf2 -salt -in notes.txt -out notes.enc
openssl enc -d -aes-256-cbc -pbkdf2 -in notes.enc -out notes.decrypted.txt
```

- Generate an RSA key pair and extract the public half:

```bash
openssl genrsa -out lab-private.pem 3072
openssl rsa -in lab-private.pem -pubout -out lab-public.pem
chmod 600 lab-private.pem
```

- The private file must stay protected. The public file is safe to share. This is a lab exercise: for real systems, key generation and storage should follow your organisation's policy, often using a hardware security module or a managed key service.

### Common mistakes
- Sending the symmetric key and the encrypted data through the same channel.
- Confusing the roles of the keys. You encrypt to someone with their public key, and they decrypt with their private key. For a signature the roles reverse.
- Leaving private keys in code repositories, chat messages, or backups with open access.
- Choosing a mode, key size or algorithm from an old tutorial instead of current guidance.

### Key terms
- **Symmetric encryption**: one shared key for both encryption and decryption.
- **Asymmetric encryption**: a public and private key pair.
- **Session key**: a temporary symmetric key made for one connection.
- **Forward secrecy**: past sessions stay safe even if a long-term key is later stolen.

## Lesson 4: Digital signatures, certificates and PKI

A hash shows a file is unchanged but not who made it. A digital signature adds that proof. Certificates and public key infrastructure let you trust a public key that belongs to a stranger.

The diagram shows a browser following a server's certificate through an intermediate CA to a root it already trusts.

{{visual:certificate-chain}}

### Key ideas
- To make a **digital signature**, the sender hashes the data and signs the hash with their **private key**. Anyone can check it with the sender's **public key**: if it verifies, the data is unchanged and only the holder of the private key could have signed it.
- That proves integrity, authentication and non-repudiation, but only if you know the public key really belongs to the claimed person or company.
- A **digital certificate** (an X.509 certificate) binds a public key to an identity, such as a domain name or a company. It lists the subject, the public key, the issuer, validity dates, the permitted uses and the issuer's signature.
- A **certificate authority (CA)** is a trusted organisation that checks identity and signs certificates. Your operating system and browser ship with a **trust store** of root CA certificates.
- Trust works as a **chain**. A server's certificate (the **leaf**) is signed by an **intermediate CA**, which is signed by a **root CA** already in your trust store. A client follows the chain and accepts it only if each signature is valid, each certificate is within its dates, and the leaf matches the name the client asked for.
- **PKI** (public key infrastructure) is everything that makes this work: CAs, certificate issuing, renewal and **revocation**. A certificate can be revoked before it expires, for example when a private key leaks. Clients check revocation using **CRLs** (certificate revocation lists) or **OCSP** (Online Certificate Status Protocol).
- **Code signing** uses the same idea for software. A signed installer shows the publisher, and the operating system reports a problem if the file was modified after signing.
- A **self-signed** certificate vouches for itself. It is fine in a lab, but clients have no reason to trust it unless it is added manually.

### In practice
- Check the Authenticode signature of a file on Windows:

```powershell
Get-AuthenticodeSignature .\installer.exe | Format-List Status, SignerCertificate
```

- A `Status` of `Valid` means the signature checks out and chains to a trusted root. `HashMismatch` means the file changed after signing, and `NotSigned` means there is no signature.
- Inspect a certificate file with OpenSSL:

```bash
openssl x509 -in server.crt -noout -subject -issuer -dates
```

- Read the chain for a task like "is this vendor genuine": who is the subject, which CA issued it, is it in date, and does it chain to a root you trust?

### Common mistakes
- Assuming a valid signature means the software is safe. It shows who signed it and that it is unchanged, not that the publisher is harmless. Malware has been signed with stolen certificates.
- Clicking through certificate warnings. Expired, mismatched or untrusted certificates are the signal.
- Installing an unknown root certificate. A root you add can vouch for any site, so only add one your organisation has approved.
- Letting certificates expire because no one tracks renewal dates.

### Key terms
- **Digital signature**: a hash signed with a private key, checkable by anyone with the public key.
- **Certificate authority (CA)**: a trusted organisation that issues certificates.
- **Chain of trust**: leaf, intermediate and root certificates linked by signatures.
- **Revocation**: cancelling a certificate before its expiry date.

## Lesson 5: TLS in practice and common misconfigurations

TLS is the protocol that puts all of this together. It protects HTTPS, secure email and many other connections, so defenders check it constantly.

### Key ideas
- **TLS** (Transport Layer Security) gives a connection confidentiality, integrity and server authentication. **SSL** is its obsolete predecessor, though people still say "SSL certificate".
- In a **TLS handshake** the client and server agree on a protocol version and a cipher suite, the server presents its certificate, the client validates the chain and name, and both sides derive fresh session keys. Everything after that is encrypted with a fast symmetric cipher.
- Use **TLS 1.2 or 1.3**. SSL 2.0 and 3.0, TLS 1.0 and TLS 1.1 are deprecated and should be disabled. TLS 1.3 removes many weak options and always uses forward secrecy.
- In ordinary HTTPS the client checks the server, but the server does not prove who the client is. **Mutual TLS (mTLS)** adds a client certificate for that.
- Common misconfigurations to look for: expired certificates, a name that does not match the site, an incomplete chain (a missing intermediate), old protocol versions or weak cipher suites enabled, and self-signed certificates on public services.
- **HSTS** (HTTP Strict Transport Security) is a response header that tells browsers to use HTTPS only for a site, which blocks downgrade tricks. **Mixed content**, an HTTPS page loading scripts over HTTP, weakens the whole page.
- TLS protects the connection between two ends, not what the ends do. A phishing site can have a perfectly valid certificate. The padlock means "encrypted to this site", not "this site is safe".

### In practice
- Look at the certificate a server presents, on a host you own or are allowed to test:

```bash
openssl s_client -connect www.example.com:443 -servername www.example.com </dev/null | openssl x509 -noout -subject -issuer -dates
```

- Test whether a server still accepts an old protocol (your own server only). The connection should fail on a hardened server. Note that some current OpenSSL builds no longer include TLS 1.1 at all, so a local error does not prove anything about the server:

```bash
openssl s_client -connect server.example.com:443 -tls1_1 </dev/null
```

- In a browser, select the padlock, open the certificate, and read the subject, issuer, validity dates and the chain. Check the response headers for `Strict-Transport-Security`. Write a short verification note: the hash result, the signature result, the chain, and any TLS risks.

### Common mistakes
- Treating the padlock as proof a site is trustworthy.
- Disabling certificate validation in scripts and tools to "make it work". That removes the protection and often ships to production.
- Keeping an old protocol version enabled for compatibility when a certificate problem should be fixed instead.
- Forgetting internal services. Self-signed or expired certificates on internal systems train staff to ignore warnings.

### Key terms
- **TLS**: the protocol that encrypts and authenticates network connections.
- **Cipher suite**: the set of algorithms a TLS connection uses.
- **HSTS**: a header telling browsers to use only HTTPS for a site.
- **Mutual TLS (mTLS)**: TLS where the client also presents a certificate.
