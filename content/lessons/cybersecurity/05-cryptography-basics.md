# Module 5: Cryptography Basics

Cryptography is the maths behind most of the protections you will manage: HTTPS, VPNs, disk encryption, password storage and signed software. You do not need to design algorithms. You need to know what each tool guarantees, what it does not, and how to spot it being used badly. This module covers hashing, symmetric and asymmetric encryption, digital signatures, certificates and PKI, and TLS. Run every command on files and servers you own or are authorised to test. Example names use the reserved domain `example.com`, so none of them point at a real system.

## Lesson 1: Why cryptography matters to defenders

Every day you rely on secrets that no one has to tell you about: the padlock in your browser, the sign-in that does not send your password across the internet in the clear, the laptop whose disk is unreadable if it is stolen. All of it rests on **cryptography**, the practice of protecting information with mathematics. You will not design any of it. Your job is to know what each tool promises, what it does not promise, and how to notice when it is being used badly. By the end of this lesson you should be able to name the four goals cryptography serves, explain what a key is and why a secret algorithm is not a defence, and ask the right questions when someone tells you "it is encrypted".

In this module the running story is a procurement ticket. Lucy Barnes in Procurement wants to approve an installer for a scheduling tool called Tidewater Scheduler, which she downloaded from a supplier's website, and she asks the security team to confirm that the file is unmodified and genuinely from the vendor. The lessons in this module give you, one at a time, every tool you need to answer her. Tidewater is an invented product, and all names here use `example.com`, a domain reserved for examples, so none of them point at a real system.

### The four goals

Module 1 introduced the CIA triad: confidentiality, integrity and availability. Cryptography serves the first two and adds two more, and it helps to keep all four apart because they are easy to confuse.

**Confidentiality** means that only the right people can read the data. **Integrity** means the data has not been changed on the way or while stored. **Authentication** means you know who sent something, or who you are talking to. **Non-repudiation** means the sender cannot credibly deny having sent it later. Each goal needs a different tool. Encryption gives confidentiality. A hash lets you detect changes. A digital signature gives integrity, authentication and non-repudiation together. The most common beginner error is to assume one tool gives them all: an encrypted message that nobody signed could have been swapped for another encrypted message by an attacker, and you would not know. The next four lessons introduce each tool in turn, and the project at the end of the module uses three of them.

### Algorithms and keys

To see what cryptography actually does, start with the oldest example. In the Caesar cipher, you shift every letter of a message a fixed number of places along the alphabet. With a shift of 3, `HELLO` becomes `KHOOR`. The original message is the **plaintext** and the scrambled version is the **ciphertext**. The method, shift the letters, is the **algorithm**. The number 3 is the **key**, the secret value that controls exactly how the algorithm behaves.

The Caesar cipher is useless today, and the reason is worth understanding. There are only 25 possible shifts, so anyone can try all of them in a minute. Modern algorithms differ in one way that matters: the number of possible keys is vast. The standard AES algorithm with a 128-bit key has more possible keys than there are grains of sand on Earth by a huge factor, so trying them all is not possible with any computer, now or in the foreseeable future. Strength comes from the size and secrecy of the key.

That leads to an idea named after the nineteenth-century cryptographer Auguste Kerckhoffs. **Kerckhoffs's principle** says a system should stay secure even if everything about it except the key is public. Good algorithms are published and attacked by researchers for years before anyone trusts them. A product that boasts of its "secret, proprietary algorithm" is a warning sign, because secret algorithms have never been reviewed by anyone able to find their flaws. As a rule, use well-known standards, never invent your own, and put your effort into protecting the keys.

### Where data needs protection

Data has three states and each needs separate protection. **Data at rest** is stored: on a laptop disk, in a database, in a backup. **Data in transit** is moving across a network, such as a web page on its way to your browser. **Data in use** is being processed in memory. Protecting one does nothing for another. Encrypting a laptop's disk protects it if the laptop is stolen, but it does nothing for a file sent in clear text over café Wi-Fi, and an encrypted database is readable by the application that opens it.

So "it is encrypted" is the start of a conversation. For every piece of sensitive data, ask three questions: is it encrypted at rest, is it encrypted in transit, and who holds the keys? The last question is the one people forget. If the key sits in the same folder as the encrypted file, or in the same code repository, the encryption protects nothing. Most real-world failures are not broken mathematics. They are lost or leaked keys, weak passwords, old protocol versions, expired certificates, and encryption that was never turned on in the first place.

### Encoding is not encryption

One more distinction saves you from a common trap. **Encoding** changes how data looks, so that it can travel or be stored in a particular format, but it uses no secret, so anyone can reverse it. Base64, which turns binary data into plain text characters, is the usual example. This command encodes the word `hello`:

```bash
echo -n "hello" | base64
```

It prints `aGVsbG8=`. That looks scrambled, but anyone can reverse it with `base64 -d`, and no key is needed. Base64 strings turn up in configuration files and scripts, and people sometimes assume that they hide something. They do not. If you find a password stored as Base64, treat it as stored in plain text.

### In practice

- Before you approve a design or review a system, ask the three questions for each sensitive item: at rest, in transit, and who holds the keys. Write down the answers. A gap, such as "in transit: no", is a finding.
- Check whether the system drive of a Windows computer is encrypted with BitLocker. Run this in a prompt opened as administrator:

```powershell
manage-bde -status C:
```

`manage-bde` is the BitLocker management tool, and `-status` reports whether the drive is encrypted, how much of it, and how it is protected. "Fully Encrypted" with a key protector listed is the healthy answer.

- On Linux, list the disks and look for the type `crypt`, which indicates a LUKS-encrypted volume:

```bash
lsblk -o NAME,TYPE,MOUNTPOINT
```

`-o` chooses which columns to show. A `crypt` line below a partition means the disk is encrypted and unlocked.

### Common mistakes

- Treating "it is encrypted" as the end of the discussion. Ask what is encrypted, with what, and where the key is kept.
- Treating encoding such as Base64 as encryption.
- Storing the key next to the data it protects.
- Trusting a product because its algorithm is secret, or inventing your own algorithm.

### Key ideas

- Cryptography serves four goals: confidentiality, integrity, authentication and non-repudiation, and different tools give different ones.
- An algorithm is public, and the key is the secret that controls it. Kerckhoffs's principle says to protect the key, not the algorithm.
- Data at rest, in transit and in use each need their own protection.
- Real failures are mostly about keys, passwords, old settings, expired certificates and missing encryption, not broken mathematics.
- Encoding is reversible by anyone and is not encryption.

### Key terms

- **Plaintext / ciphertext**: the readable data and its encrypted form.
- **Algorithm**: the method used to encrypt and decrypt.
- **Key**: the secret value that controls encryption and decryption.
- **Authentication**: knowing who sent something or who you are talking to.
- **Non-repudiation**: evidence that stops a sender denying they sent something.
- **Kerckhoffs's principle**: a system should stay secure even if everything but the key is public.
- **Data at rest / in transit / in use**: stored data, data moving over a network, and data being processed.
- **Encoding**: a reversible change of format that uses no secret.

## Lesson 2: Hashing and file integrity

Lucy's first question is the simplest: "Is the file I downloaded the file the vendor published?" You could answer by comparing the two files byte by byte, but you do not have the vendor's copy, and the installer is 80 megabytes. A **hash** solves this. It is a short fingerprint of any amount of data, and two files with the same fingerprint are, for all practical purposes, the same file. By the end of this lesson you should be able to explain what a hash function does and which properties make it useful, check a download against a published hash, and explain why passwords need special treatment.

### What a hash function does

A **cryptographic hash function** takes input of any size, a word, a document or a whole disk image, and produces a fixed-size output called a **hash**, **digest** or **checksum**. SHA-256, the function used throughout this module, always produces 256 bits, which is written as 64 hexadecimal characters. Try it on a tiny input:

```bash
echo -n "hello" | sha256sum
```

The result is `2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824`. The `-n` stops `echo` from adding a new line, which would change the input and so the hash. Now change one letter to a capital:

```bash
echo -n "Hello" | sha256sum
```

The result is `185f8db32271fe25f561a6fc938b2e264306ec304eda518007d1764826381969`. Nothing about the two outputs looks related, even though the inputs differ by one character. Three properties explain why this is useful. A hash is **deterministic**: the same input always gives the same output, so two people can compute it independently and compare. It is **one-way**: from the hash you cannot work back to the input. And it shows the **avalanche effect**: a tiny change to the input changes the output completely, so a modified file cannot hide behind a similar-looking hash.

A fourth property keeps the system honest. A good hash resists **collisions**: it must be infeasible to find two different inputs that produce the same hash. If an attacker could craft a malicious file with the same hash as a genuine one, the check would be worthless. Practical collision attacks exist for MD5 and SHA-1, so do not use them where an attacker could gain from it. Use SHA-256 or another member of the SHA-2 family, or SHA-3. Older tools still print MD5 values and you may see them in a report. Treat them as a way to spot accidental damage, never as proof against tampering.

### Checking a download

Here is the procedure Lucy's ticket needs. The vendor publishes the hash of `tidewater-setup-4.2.exe` on its site. You compute the hash of the file you downloaded and compare. On Windows, PowerShell calculates a file's hash with `Get-FileHash`, and SHA-256 is its default algorithm:

```powershell
Get-FileHash .\tidewater-setup-4.2.exe -Algorithm SHA256
```

On Linux, the same job is done by:

```bash
sha256sum tidewater-setup-4.2.exe
```

Do not compare 64 characters by eye. A single changed character means a different file, and people skim. Let the computer do it, by giving `sha256sum` the published value together with the file name, and asking it to check:

```bash
echo "<published-hash>  tidewater-setup-4.2.exe" | sha256sum --check
```

Put the real 64-character hash in place of `<published-hash>`, and keep the two spaces before the file name. It prints `tidewater-setup-4.2.exe: OK` on a match and `FAILED` when the hash differs. In PowerShell, the same comparison is a one-line equality test that prints `True` or `False`, and `-eq` ignores letter case, which matters because tools print hashes in upper or lower case:

```powershell
(Get-FileHash .\tidewater-setup-4.2.exe).Hash -eq "<published-hash>"
```

What does a match tell you? That your file equals the file whose hash the publisher published. It does not tell you the publisher is trustworthy, and it does not tell you the hash itself is genuine. This second point is the one that catches people. If the hash sits on the same web page as the download, an attacker who can replace the file can replace the hash too, and the check passes on a tampered file. The hash must come through a different, trustworthy channel: another site, a signed email, or a signed file. Proving who made a file needs a signature, which lesson 4 covers.

### Hashes with a key: HMAC

A plain hash has no secret in it, so anyone can calculate it. That is fine for spotting accidental corruption, but it proves nothing about who made the data: an attacker who changes a message just calculates a new hash for it. A **message authentication code (MAC)** fixes this by mixing a secret key into the calculation. The standard form is **HMAC**, which combines a hash function with a key. Only someone who knows the key can produce a valid code, so a matching HMAC proves both that the data is unchanged and that it came from someone holding the key. You will meet HMAC inside secure web sessions and in signed API requests. For now remember the rule: a hash detects change, a keyed hash detects change and origin.

### Why passwords need a different kind of hash

Systems should not store your password. They store a hash of it, so that when you sign in, the system hashes what you typed and compares. If the database is stolen, the attacker gets hashes, not passwords.

But SHA-256 is a poor choice for this, and the reason is speed. SHA-256 is designed to be fast, and a modern graphics card can test billions of guesses a second against a stolen hash, and most people's passwords are guessable. Two defences are standard. First, a **salt**: a random value, unique to each user, added to the password before hashing. Two users with the same password then get different hashes, and an attacker cannot use a pre-calculated table of common passwords and their hashes. Second, a deliberately slow hash made for passwords, such as **Argon2id**, **scrypt** or **bcrypt**, which makes each guess cost real time and memory. The OWASP Password Storage Cheat Sheet lists the current recommendations. When you review an application and find passwords stored with a plain fast hash, or with no salt, report it.

### In practice

- Verify an installer for a ticket like Lucy's. Download from the vendor, compute the SHA-256, and compare with a value obtained from a separate trustworthy channel. Record the file name, the algorithm, the computed hash, the published hash and whether they match.
- If the hash does not match, do not install. Download again, in case the transfer was damaged, and compare. If it still differs, report it to the vendor and to your security team, because a mismatch can mean tampering as well as corruption.
- When you find a file in an incident, compute its hash so it can be looked up and shared without sending the file itself, as you saw when searching for indicators in Module 2.

### Common mistakes

- Using MD5 or SHA-1 for security decisions because an older tool still shows them.
- Trusting a hash published on the same page as the file.
- Storing passwords with a plain fast hash and no salt.
- Calling a hash "encryption". A hash cannot be reversed, and encryption can with the key.
- Comparing hashes by eye instead of by command.

### Key ideas

- A hash function turns any input into a fixed-size fingerprint that is deterministic, one-way and changes completely when the input changes.
- Good hashes resist collisions. Use SHA-256 or better, not MD5 or SHA-1.
- A hash match proves a file equals what the publisher hashed, but only if the published hash came by a trustworthy channel.
- HMAC mixes in a secret key, so it proves origin as well as integrity.
- Passwords need a salt and a slow, purpose-built hash such as Argon2id, scrypt or bcrypt.

### Key terms

- **Hash (digest, checksum)**: the fixed-size fingerprint a hash function produces.
- **Collision**: two different inputs that give the same hash.
- **Avalanche effect**: a tiny change in input changes the whole output.
- **HMAC**: a hash combined with a secret key to prove integrity and origin.
- **Salt**: random data added to a password before hashing.
- **Argon2id, scrypt, bcrypt**: deliberately slow hash functions made for passwords.

## Lesson 3: Symmetric and asymmetric encryption

Suppose the vendor wants to send Lucy a licence file that nobody else should read. The vendor can encrypt it, but to do so both sides must have the right key, and that raises an awkward question: how does the vendor give Lucy the key without somebody else seeing it? Solving that problem is the reason there are two families of encryption. This lesson explains both, why real systems combine them, and what the choices you may see in a configuration (such as "AES-256-GCM") mean. By the end you should be able to say which family suits which job, what a key pair is and who holds which half, and why a stolen key from the past should not expose old traffic.

### One shared key: symmetric encryption

In **symmetric encryption**, the same key encrypts and decrypts. Think of a padlocked box with one key: whoever has the key can lock it and unlock it. The standard algorithm is **AES** (Advanced Encryption Standard), which works with keys of 128, 192 or 256 bits. It is fast, because it is simple arithmetic that modern processors even have special instructions for, and that is why it protects large amounts of data such as whole disks, backups and the traffic of a network connection.

Its weakness is not the maths but the logistics, called **key distribution**. For the vendor and Lucy to use it, both need the same secret, and it must reach them before the first message. If you send it over an untrusted channel, anyone watching has it too. With ten people who all need to talk privately in pairs, you need 45 different keys. The approach does not scale to strangers on the internet.

### Two linked keys: asymmetric encryption

**Asymmetric encryption**, also called public-key encryption, solves this with a **key pair**: two mathematically linked keys, generated together. The **public key** can be given to anybody and is not secret. The **private key** is kept secret by its owner and never shared. Data locked with the public key can only be unlocked with the matching private key. Imagine a letterbox with a slot: anyone can post a letter through it, but only the owner with the key can take letters out.

So the vendor does not need a secret channel. Lucy generates a pair, publishes the public key, and the vendor encrypts with it. Even if every attacker on the internet has the public key, only Lucy's private key can decrypt. The common algorithms are **RSA** and elliptic-curve cryptography (**ECC**), and ECC reaches the same strength with much smaller keys. The roles reverse for signatures, as the next lesson shows: you sign with your private key and others check with your public key.

Asymmetric operations are far slower than symmetric ones and suit only small amounts of data. So nobody encrypts an 80-megabyte file with RSA. Instead, protocols use both.

### The hybrid design

Real systems use asymmetric methods to solve the key distribution problem and symmetric methods to do the heavy work. When your browser connects to a site, the two sides use asymmetric techniques to agree on a fresh, random symmetric key that lasts only for that connection, called a **session key**. From then on, AES with the session key encrypts all the traffic. You get the safety of public-key methods at the speed of symmetric ones.

How can two parties agree on a secret key across an open network where everyone is listening? A **key exchange** such as Diffie-Hellman does exactly that: each side contributes a value, they exchange a small amount of public information, and each independently calculates the same shared secret, which an eavesdropper cannot work out from what was exchanged. When the values used are fresh for every connection (**ephemeral**), the design gives **forward secrecy**. If an attacker has recorded years of encrypted traffic and then steals the server's long-term private key, they still cannot decrypt the old sessions, because the session keys were never derived from that key and were thrown away. Without forward secrecy, one stolen key unlocks the whole recording.

### Modes and key sizes

An algorithm like AES encrypts a fixed-size block of 16 bytes. To encrypt a longer message, a **mode** says how the blocks are chained. The choice matters. **ECB** mode encrypts each block independently, so identical blocks of plaintext give identical blocks of ciphertext and patterns show through; never use it. **GCM** is an authenticated mode: besides scrambling the data, it adds a check that detects any change, so it gives integrity along with confidentiality. When a configuration offers AES-256-GCM, that is a good choice. Older **CBC** mode scrambles data but does not detect tampering by itself, which has caused real attacks, so it needs a separate integrity check.

Key size has a standard answer. For symmetric keys, 128 bits is already out of reach for brute force, and 256 bits adds margin. For RSA, current NIST guidance treats 2048-bit keys as the minimum, with 3072 bits for longer-term protection. Do not choose bigger numbers to feel safer. A longer key does not repair poor storage, and NIST publishes current recommendations (SP 800-57 and related documents) that you should follow rather than a tutorial from years ago.

### In practice

- In your lab, encrypt a practice file with a password and decrypt it again using OpenSSL. This only demonstrates the idea. It uses a password to derive an AES key.

```bash
openssl enc -aes-256-cbc -pbkdf2 -salt -in notes.txt -out notes.enc
openssl enc -d -aes-256-cbc -pbkdf2 -in notes.enc -out notes.decrypted.txt
```

`enc` is OpenSSL's file-encryption command. `-aes-256-cbc` picks AES with a 256-bit key in CBC mode, `-pbkdf2` makes it turn your password into a key with a slow, proper method, `-salt` adds randomness, and `-d` means decrypt. OpenSSL asks for the password both times. Open `notes.enc` in a text editor and you will see unreadable bytes.

- Generate an RSA key pair and extract the public half:

```bash
openssl genrsa -out lab-private.pem 3072
openssl rsa -in lab-private.pem -pubout -out lab-public.pem
chmod 600 lab-private.pem
```

The first line creates a 3072-bit private key (its file also holds the public half). The second extracts only the public key. The third makes the private file readable by you alone. Share `lab-public.pem` freely and keep `lab-private.pem` secret. For anything real, your organisation's policy decides how keys are made and stored, often in a hardware security module or a managed key service, never in a home folder.

- When you read a configuration or a vendor document, translate the cipher names. "AES-256-GCM" means symmetric, strong key, authenticated mode: good. "ECB" or "RSA with a 1024-bit key" are findings to report.

### Common mistakes

- Sending a symmetric key and the data it protects through the same channel.
- Mixing up the roles. You encrypt to someone using their public key, and they decrypt with their private key. For a signature, the roles reverse.
- Leaving private keys in code repositories, chat messages or open backups.
- Choosing a mode, key size or algorithm from an old tutorial instead of current guidance.

### Key ideas

- Symmetric encryption uses one shared key and is fast, but sharing the key safely is hard.
- Asymmetric encryption uses a public key anyone can have and a private key only the owner has, and solves key distribution but is slow.
- Real protocols are hybrid: asymmetric methods agree a session key, and AES protects the data.
- Ephemeral key exchange gives forward secrecy, so a later key theft does not expose recorded traffic.
- Prefer authenticated modes like GCM, never ECB, and follow current NIST guidance on key sizes.

### Key terms

- **Symmetric encryption**: one shared key for both encryption and decryption.
- **Asymmetric encryption**: encryption using a public and private key pair.
- **Key pair**: a public key and its matching private key.
- **AES**: the standard symmetric algorithm, with 128-, 192- or 256-bit keys.
- **RSA / ECC**: the two common families of public-key algorithms.
- **Session key**: a temporary symmetric key made for one connection.
- **Forward secrecy**: past sessions stay safe even if a long-term key is later stolen.
- **Mode (GCM, CBC, ECB)**: how a block cipher handles messages longer than one block.

## Lesson 4: Digital signatures, certificates and PKI

A hash shows that a file is unchanged, but only if you trust where the hash came from, and it says nothing about who made the file. Lucy needs more than that: she needs to know the installer came from Tidewater and nobody tampered with it afterwards. A **digital signature** gives exactly that. But a signature raises its own question: how do you know the public key you are checking against really belongs to Tidewater and not to an impostor? Certificates and a system called public key infrastructure answer it. By the end of this lesson you should be able to explain how a signature is made and checked, what a certificate contains, how a browser or Windows decides to trust one, and how to check an installer's signature.

### How a digital signature works

A signature uses the key pair from the last lesson, but in the opposite direction. To sign a file, the sender first calculates its hash, which is a short fingerprint, and then transforms that hash using their **private key**. The result is the signature, and it travels with the file. Hashing first keeps the signing fast, since only a short value is signed instead of 80 megabytes.

To check it, anyone takes the file, calculates its hash again, and uses the sender's **public key** to test the signature against that hash. If the two agree, two things are true. The file has not changed since it was signed, because any change would give a different hash. And only the holder of the private key could have produced that signature, because nobody else can. So a signature gives integrity, authentication and non-repudiation at once. If it fails to verify, either the file was altered or the signature was made with a different key, and in both cases you should not trust the file.

There is a catch, and it is the heart of this lesson. A signature only proves "this was signed by whoever holds the private key that matches this public key". It says nothing about who that is. An attacker can generate their own key pair, sign malware, and hand you their public key saying "I am Tidewater". You need a trustworthy way to bind a public key to a real identity.

### Certificates bind a key to an identity

A **digital certificate**, in the standard X.509 format, is a signed statement that says "this public key belongs to this subject". It lists the subject (a domain name or a company), the subject's public key, the issuer who vouches for it, the dates between which it is valid, what the key may be used for, and the issuer's own digital signature over all of that. The signature is what makes it unforgeable: changing a single field would invalidate it.

The issuer is a **certificate authority (CA)**: an organisation that checks who is asking for a certificate and then signs it. Before a CA issues a certificate for `downloads.example.com`, it checks that the requester controls that domain, and for some certificates it checks the legal identity of the company as well. Your operating system and browser come with a built-in list of CAs they trust, called the **trust store**. If a certificate is signed by a CA in that list, your device accepts it.

### The chain of trust

CAs do not sign everything with their most valuable key. A **root CA** keeps its key very tightly guarded, and uses it only to sign a few **intermediate CA** certificates. The intermediates do the daily signing of **leaf** certificates, which are the ones that sit on a website or an installer. So trust works as a chain, like a reference from a person you trust: the browser knows the root, the root vouches for the intermediate, the intermediate vouches for the leaf.

Follow that chain in the diagram. The browser starts at the server's leaf certificate, checks who signed it, follows that to the intermediate, and then to a root it already holds.

{{visual:certificate-chain}}

The client accepts a certificate only when every check passes. Each signature along the chain must verify. Every certificate must be inside its validity dates. The chain must end at a root in the trust store. And the leaf must match the name the client asked for: a certificate for `shop.example.com` is not valid for `downloads.example.com`. If any one fails, the browser shows a warning, and the warning is meaningful: it is telling you that the identity is not proven.

### Expiry and revocation

Certificates expire, on purpose, so that a stolen key stops working after a time. Public website certificates have increasingly short lifetimes, which is why organisations automate renewal. A certificate that expires unnoticed takes a service down, and is one of the most common causes of "the site is broken" tickets.

Sometimes a certificate must be cancelled before its end date, for example when its private key has leaked. This is **revocation**. Clients can check using a **certificate revocation list (CRL)**, a published list of cancelled certificates, or **OCSP** (the Online Certificate Status Protocol), where the client asks the CA whether one specific certificate is still good. Revocation checking is imperfect in practice, which is another reason to protect private keys and to keep lifetimes short.

### Signing software

Certificates also protect software. **Code signing** uses the same method: a publisher signs their installer with a key whose certificate was issued to their company. On Windows, this format is called Authenticode. When you run a signed installer, Windows shows the publisher's name, and if the file was changed after signing, it reports a problem. A **self-signed** certificate, which vouches for itself with no CA, is fine in a lab, but nobody has a reason to trust it unless it has been added manually.

A valid signature is useful evidence, not a guarantee of safety. It proves who signed the file and that it is unchanged. It does not prove the signer is harmless, and attackers have signed malware with stolen certificates. So when you verify an installer, you also ask who the signer is and whether that is who you expected.

### In practice

- Check the signature of Lucy's installer on Windows. `Get-AuthenticodeSignature` reads the signature of a file, and `Format-List` prints the fields:

```powershell
Get-AuthenticodeSignature .\tidewater-setup-4.2.exe | Format-List Status, SignerCertificate
```

`Status` is the verdict. `Valid` means the signature checks out and chains to a trusted root. `HashMismatch` means the file changed after signing. `NotSigned` means there is no signature at all, and `UnknownError` or `NotTrusted` means something in the chain cannot be validated. `SignerCertificate` shows who signed: check the name is the vendor you expected.

- Inspect a certificate file with OpenSSL. The three flags after `-noout` choose which fields to print:

```bash
openssl x509 -in server.crt -noout -subject -issuer -dates
```

A lab certificate you create yourself shows the same name as both subject and issuer, because it is self-signed. A real server certificate shows a different, recognisable issuer.

- Answer a ticket like "is this vendor genuine" by reading the chain: who is the subject, which CA issued it, is it in date, and does it chain to a root that your device trusts? Write these facts down in the verification note.

### Common mistakes

- Assuming a valid signature means the software is safe.
- Clicking through certificate warnings. An expired, mismatched or untrusted certificate is the signal to stop.
- Installing an unknown root certificate. A root you add can vouch for any site, so add only roots your organisation has approved.
- Letting certificates expire because nobody tracks renewal dates.

### Key ideas

- A digital signature is a hash signed with a private key. Anyone can check it with the public key, and it proves integrity, authentication and non-repudiation.
- A signature is only as meaningful as your trust that the public key belongs to the named signer.
- A certificate is a signed statement binding a public key to an identity, issued by a certificate authority.
- Trust follows a chain from leaf to intermediate to a root in the trust store, and the name and dates must also match.
- Revocation cancels a certificate early, and code signing applies the same idea to software.

### Key terms

- **Digital signature**: a hash signed with a private key, checkable by anyone with the public key.
- **Digital certificate (X.509)**: a signed statement that binds a public key to a subject.
- **Certificate authority (CA)**: a trusted organisation that issues certificates.
- **Trust store**: the list of root CAs a device trusts.
- **Chain of trust**: leaf, intermediate and root certificates linked by signatures.
- **Revocation (CRL, OCSP)**: cancelling a certificate before its expiry date, and the ways of checking it.
- **Code signing**: signing software so users can verify its publisher and that it is unchanged.
- **Self-signed certificate**: a certificate that vouches for itself.

## Lesson 5: TLS in practice and common misconfigurations

Lucy's ticket has one last part. The download page for the installer looked fine in the browser, with a padlock, but she wants to know whether the connection that carried the file was safe. The protocol behind that padlock is **TLS**, which combines everything in this module: hashes for integrity, key exchange and symmetric encryption for confidentiality, and certificates for identity. Defenders look at TLS constantly, because it protects web sites, email and most other traffic, and because it is so often set up badly. By the end of this lesson you should be able to describe how a TLS connection starts, name the common misconfigurations, check a server's certificate and protocol version, and explain what the padlock does and does not mean.

### What TLS gives a connection

**TLS** (Transport Layer Security) provides three things for a network connection: confidentiality, because the data is encrypted; integrity, because tampering is detected; and server authentication, because the server proves its identity with a certificate. Its predecessor, **SSL**, is obsolete, though people still say "SSL certificate" out of habit. When you see HTTPS in a web address, HTTP is running inside a TLS connection. To see why this matters, picture Lucy downloading the installer over café Wi-Fi with plain HTTP. Anyone on that network could read what she requests and, worse, change the file on its way to her laptop without either end noticing. With TLS, an eavesdropper sees only scrambled bytes, and a tampered message fails its integrity check and is rejected.

### How a connection starts: the handshake

Before any web page is sent, the two sides run a short negotiation called the **TLS handshake**. In outline, with the browser as the client and `downloads.example.com` as the server, it goes like this:

1. The client says hello. It lists the protocol versions and **cipher suites** (combinations of algorithms) it supports, names the site it wants, and sends its half of a key exchange.
2. The server picks a version and a cipher suite from that list, and sends its half of the key exchange together with its certificate.
3. The client checks the certificate: the chain to a trusted root, the dates, and that the name matches `downloads.example.com`. If the check fails, the browser warns the user.
4. Both sides now calculate the same session keys from the key exchange, and each proves it has them.
5. From this point everything is encrypted with a fast symmetric cipher, such as AES in GCM mode.

Two details are worth knowing. The client sends its half of the key exchange in the very first message, so in TLS 1.3 the handshake needs only one round trip before encrypted data can flow, which is one reason the newer version feels faster. And the client names the site it wants in that first message, because one server address often hosts many sites, each with its own certificate. If the certificate check in step 3 fails, a well-behaved client stops and tells the user, and that warning page is the protocol doing its job.

The handshake therefore uses each tool from this module in turn: a certificate to authenticate, a key exchange for the secret, and AES for the data. A good setup uses ephemeral keys, so it has forward secrecy too.

### Which versions to allow

Only **TLS 1.2 and TLS 1.3** should be enabled today. SSL 2.0 and 3.0, TLS 1.0 and TLS 1.1 are deprecated and have known weaknesses, and standards bodies have formally retired them. TLS 1.3 is the newest. It removed many of the old weak options, finishes the handshake faster, and does its normal key exchange with fresh keys for every connection, so it gives forward secrecy. (The standard also allows a resumption mode that skips the fresh exchange and loses that protection, which is one reason to keep resumption settings at their defaults.) Weak cipher suites deserve a word, because the names in a scan report can look alike. Suites built on RC4, on 3DES, or with no encryption at all (null ciphers) are known to be weak and should be switched off, and the server should offer only modern AES-GCM or ChaCha20 suites. You do not need to memorise suite names. You need to know that the safe set is small, that it is documented by Mozilla and in the NIST guidelines for TLS, and that a scan listing anything outside it is a finding.

Vulnerability scans often report "TLS 1.0 enabled" as a finding for exactly this reason.

In ordinary HTTPS, only the server proves who it is. **Mutual TLS (mTLS)** adds a certificate for the client as well, so both sides authenticate. It is common between internal services, where no human is typing a password.

### The common misconfigurations

When you audit a TLS setup, look for the same handful of faults. Most of them are caused by neglect more than by attack, so a good habit is to keep an inventory of every certificate your organisation relies on, with its expiry date and an owner, and to set an alert well before each date. An **expired certificate** is the most frequent, and it usually means nobody tracked the renewal. A **name mismatch**, where the certificate is for a different host name, gives browsers a warning. An **incomplete chain** happens when the server sends only its leaf certificate and not the intermediate, which some clients accept and others reject, so the fault appears only for some users. **Old protocol versions or weak cipher suites** left enabled for compatibility are a finding. A **self-signed certificate** on a public service teaches users to click through warnings.

Two further settings affect the browser. **HSTS** (HTTP Strict Transport Security) is a response header that tells the browser to use only HTTPS for that site for a set period. It stops an attacker forcing the browser back to unencrypted HTTP. **Mixed content** is an HTTPS page that loads a script or image over plain HTTP. Anyone on the network can alter that script, so one insecure item weakens the whole page.

### What the padlock does not mean

TLS protects the connection between two ends. It says nothing about how trustworthy the other end is. A criminal can register `tidewater-downloads.example.net`, get a perfectly valid certificate for it, and serve malware over a fully padlocked connection. The padlock means "your connection is encrypted to whoever owns this name". It does not mean "this site is safe". This is why Lucy cannot answer her question from the padlock alone, and why the hash and signature checks matter: they tell you about the file, which TLS cannot do.

### In practice

- Look at the certificate a server presents, on a host you own or are allowed to test:

```bash
openssl s_client -connect www.example.com:443 -servername www.example.com </dev/null | openssl x509 -noout -subject -issuer -dates
```

`s_client` opens a TLS connection and prints what the server sent. `-servername` tells the server which site you want (several sites can share one address), and `</dev/null` ends the session at once. The output is piped to `openssl x509`, which prints the subject, the issuer and the validity dates. Check the dates and that the subject matches the name.

- Test whether a server still accepts an old protocol, on your own server only. On a hardened server the connection should fail. Some current OpenSSL builds no longer include TLS 1.1 at all, so a local error proves nothing about the server:

```bash
openssl s_client -connect server.example.com:443 -tls1_1 </dev/null
```

- Check whether a site sends the HSTS header. `curl -I` fetches only the response headers, and `grep` picks the one you want:

```bash
curl -sI https://www.example.com | grep -i strict-transport-security
```

No output means the header is missing. Where it exists it looks like `Strict-Transport-Security: max-age=31536000`.

- In a browser, select the padlock, open the certificate and read the subject, issuer, validity dates and the chain. For the module project, finish with a short verification note: the hash result, the signature result, the certificate chain, and any TLS risks you noticed on the download page.

### Common mistakes

- Treating the padlock as proof that a site is trustworthy.
- Turning off certificate validation in a script or tool to make it work. That removes the protection, and the setting often reaches production.
- Keeping an old protocol version enabled for compatibility when the real fix is to repair the certificate or the client.
- Forgetting internal services. Self-signed or expired certificates inside the network train staff to ignore warnings.

### Key ideas

- TLS gives a connection confidentiality, integrity and server authentication, and HTTPS is HTTP inside TLS.
- The handshake agrees a version and cipher suite, presents and checks a certificate, and derives session keys for fast symmetric encryption.
- Enable TLS 1.2 and 1.3 only. Older versions are deprecated.
- Common faults are expired or mismatched certificates, incomplete chains, old protocols, weak ciphers and self-signed certificates in public use.
- HSTS forces HTTPS in browsers, and mixed content weakens a page.
- The padlock means the connection is encrypted, not that the site is safe.

### Key terms

- **TLS**: the protocol that encrypts and authenticates network connections.
- **TLS handshake**: the negotiation that starts a TLS connection.
- **Cipher suite**: the set of algorithms a TLS connection uses.
- **Mutual TLS (mTLS)**: TLS where the client also presents a certificate.
- **HSTS**: a header telling browsers to use only HTTPS for a site.
- **Mixed content**: an HTTPS page that loads parts over plain HTTP.
