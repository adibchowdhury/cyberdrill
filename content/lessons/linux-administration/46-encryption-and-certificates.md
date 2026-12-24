# Module 46: Encryption and Certificates

Encryption turns readable data into data that is useless without a key. On a Linux server you meet it in three places: disks and files that must stay private when nobody is logged in, connections that cross a network, and the certificates that let a client trust a server. This module covers the vocabulary, LUKS disk encryption, GnuPG (GPG) for files and signatures, certificates with `openssl`, and the habits that keep keys and certificates from becoming the cause of an outage.


## Lesson 1: Encryption at rest and in transit

Picture a small accounting firm, Northwind Books, with a file server called `fs01` that holds payroll spreadsheets. Two things could go wrong. Someone could carry away a disk from the server room, or a laptop with a copy of the data, and read everything at home. Or someone could listen on the network while a manager downloads a spreadsheet, and read it as it passes. Encryption is the tool for both problems, but they are different problems and Linux has different tools for each. After this lesson you will be able to say which kind of protection a piece of data needs, explain how keys make encryption work, and recognise which Linux tool belongs to which job.

### Two places data can be exposed

Data is in one of two states. It is **at rest** when it sits on a disk, a backup tape, a virtual machine image or a cloud volume. It is **in transit** when it moves across a network, for example from a browser to a web server or from one data centre to another. Protection for each is called **encryption at rest** and **encryption in transit**.

The distinction matters because one does not give you the other. If `fs01` encrypts its disk but the manager downloads the file over plain HTTP, anyone on the network path can read it. If the download uses HTTPS but the disk is not encrypted, a stolen disk gives up every file. For each piece of data, ask two questions: where does it sit, and where does it travel? Then protect both.

### What encryption does and what a key is

**Encryption** scrambles readable data, called plaintext, into unreadable data, called ciphertext, using an algorithm and a secret value called a **key**. The algorithm, such as AES, is public and has been studied for years. The security comes entirely from the key, so everything depends on keeping the key secret and not losing it. Decryption reverses the process, but only with the right key.

There are two families. **Symmetric encryption** uses one key to lock and the same key to unlock. It is fast, which is why it is used for the bulk of the data: whole disks and whole network sessions. Its weakness is sharing: how do two computers that have never met agree on a secret key without someone overhearing? **Asymmetric encryption** solves that by using a key pair. A **public key** can be shared with anyone and is used to encrypt or to verify a signature. A **private key** is kept secret and is used to decrypt or to sign. What the public key locks, only the private key can unlock. It is slower, so real systems combine the two. TLS and SSH use asymmetric cryptography to agree on a temporary session key, then switch to fast symmetric encryption for the data.

### Hashes are not encryption

A **hash** is a fixed-size fingerprint calculated from data, such as the output of `sha256sum`. Change one byte of the data and the fingerprint changes completely, and you cannot work backwards from the fingerprint to the data. That makes hashes ideal for checking integrity: if the checksum of the download matches the one the publisher lists, the file has not been altered. They are also a building block of digital signatures. But a hash does not hide anything, so never call it encryption. The same warning applies to **encoding** such as Base64, which only changes how bytes are written as text and gives no secrecy at all.

### Which Linux tool protects what

For data at rest, the standard answer for whole disks and partitions is **LUKS**, covered in the next lesson. It protects a machine that is switched off or a disk that has been removed. For single files, backups or messages that you send to someone, you use **GnuPG** (Lesson 3). For data in transit, the common protocol is **TLS**, which protects HTTPS, mail and many other services, and its certificates are the subject of Lessons 4 and 5. **SSH** protects remote shells and file copies, and VPNs such as WireGuard and IPsec protect whole network links.

Be clear about the limits. Disk encryption protects a disk that is stolen or a server that is switched off. Once the volume is unlocked and mounted, any process allowed to read the files can read them, so disk encryption does not replace file permissions or access control. Encryption also moves the difficulty into **key management**. A strong cipher with a weak passphrase gives little protection, and a key that is lost gives you no data. A key stored on the same disk as the data it protects is no protection at all. Most of this module is about handling keys sensibly.

### In practice

For each system you look after, write down where the data sits and where it travels, and note which protection covers each.

Check from the command line that a service really uses TLS, and see which certificate it presents:

```bash
curl -vI https://www.example.com 2>&1 | grep -E 'SSL connection|subject:|expire date'
```

`curl -v` prints the connection details, `-I` fetches only the headers, and `grep` keeps the lines about the TLS connection and the certificate's subject and expiry date.

Compare a downloaded file with the checksum the publisher lists:

```bash
sha256sum ubuntu-24.04-live-server-amd64.iso
```

If the long hexadecimal result matches the published value exactly, the file is intact.

See which block devices are already encrypted. A `crypt` entry in the TYPE column is a LUKS mapping:

```bash
lsblk -o NAME,TYPE,FSTYPE,MOUNTPOINTS
```

### Common mistakes

- Encrypting a disk and assuming the data is safe while the server is running and the volume is unlocked.
- Using plain HTTP, FTP or Telnet for anything that carries passwords or personal data.
- Confusing a hash with encryption, or "encoded" with "encrypted". Base64 is an encoding and gives no secrecy.
- Storing the key on the same disk as the data it protects.

### Key ideas

- Data can be exposed at rest or in transit, and each needs its own protection.
- Encryption depends on a secret key; symmetric uses one shared key and asymmetric uses a public and private pair.
- TLS and SSH use asymmetric cryptography to set up a session, then symmetric encryption for the data.
- A hash is a fingerprint for integrity, not encryption.
- Disk encryption protects a stopped machine or removed disk; key management decides whether it works.

### Key terms

- **Encryption at rest / in transit**: protection of stored data, protection of data on the network.
- **Symmetric / asymmetric**: one shared key, or a public and private key pair.
- **Public key / private key**: the part you share, and the part you keep secret.
- **Hash**: a fixed-size fingerprint of data that cannot be reversed.
- **TLS**: Transport Layer Security, the protocol behind HTTPS.

## Lesson 2: Disk encryption with LUKS

If someone steals the server `fs01` from Northwind Books, or just pulls a disk out of it, they can plug that disk into their own computer and read it, ignoring every file permission you set, because permissions are enforced by the running operating system and not by the disk. Encrypting the disk closes this gap. On Linux the standard way is **LUKS** (Linux Unified Key Setup), managed with the `cryptsetup` command. After this lesson you will be able to encrypt a partition, use it, make it unlock at boot, and protect yourself against losing access to it.

### How LUKS sits between the disk and the filesystem

LUKS works below the filesystem, on a **block device**: a partition, a whole disk or an LVM logical volume. Everything written to the device is encrypted before it reaches the disk, and everything read is decrypted on the way back. The filesystem above never knows. That is why you do not put a filesystem on the raw partition. You open the LUKS device, which creates a decrypted view called a **mapper device** at `/dev/mapper/<name>`, then you create a filesystem on that view and mount it. Closing the device removes the view, and the disk goes back to being unreadable.

Picture a safe built into a cabinet. The partition is the locked safe. `cryptsetup open` unlocks it and presents the contents as a drawer called `/dev/mapper/hrdata`. The filesystem lives in the drawer, and when you close it the drawer is locked again.

### The header, the master key and keyslots

At the start of the device LUKS stores a **header**. Inside is a randomly generated **master key**, and the master key is what actually encrypts the data. The master key itself is never stored in the clear. Instead the header holds up to several **keyslots**, and each keyslot contains a copy of the master key encrypted by one passphrase or key file. When you enter a passphrase, LUKS tries it against the keyslots, and if one unlocks, the master key becomes available and the data can be read.

This design has useful consequences. Several people, or several methods, can each have their own keyslot for the same volume. You can add a recovery passphrase, or remove one person's slot when they leave, without re-encrypting the data, because the master key does not change. It also means the header is critical. If it is damaged or overwritten and you have no copy, the data is gone for good, even if you know the passphrase, because the keyslots are lost. Back up the header and keep the copy somewhere other than the server.

Current `cryptsetup` creates LUKS2 volumes by default. The usual cipher is AES in XTS mode (`aes-xts-plain64`). The defaults are well chosen, so do not tune them without a reason.

### Creating and using a volume

You format a device with `cryptsetup luksFormat`, which writes the header and sets the first passphrase. This **destroys** whatever was on the device, so use it only on a new or empty partition or logical volume, and check the device name twice. Then `cryptsetup open` takes the device and a name of your choice and creates the mapper device. You make a filesystem on `/dev/mapper/<name>` with `mkfs`, and mount it like any other filesystem. When you are finished you unmount and run `cryptsetup close`.

Adding more access is done with `luksAddKey`, which asks for an existing passphrase and then a new one. A common pattern is to give the administrator a daily passphrase and store a long recovery passphrase in a safe or password manager.

### Unlocking at boot

A volume that is not needed at boot can be opened by hand. For one that is, two files are involved. `/etc/crypttab` lists the encrypted devices to open, one per line, as name, device, key file (or `none`) and options. With `none`, the system asks for the passphrase at the console during boot. Once the mapper device exists, `/etc/fstab` mounts it like any other filesystem, using `/dev/mapper/<name>` in the first column. Both files must agree, or the boot stops waiting for a device that never appears.

The difficulty is a server that must start unattended. Someone has to supply the passphrase, or you use a key file stored elsewhere, a network key service, or a TPM-based setup. Each is a trade-off between convenience and security, and Lesson 6 shows the two best ones.

### In practice

Encrypt a new partition, open it, create a filesystem and mount it. The device name here is an example; confirm yours with `lsblk` first:

```bash
sudo cryptsetup luksFormat /dev/vdb1
sudo cryptsetup open /dev/vdb1 hrdata
sudo mkfs.ext4 /dev/mapper/hrdata
sudo mkdir -p /srv/hr
sudo mount /dev/mapper/hrdata /srv/hr
```

`luksFormat` asks you to type YES in capitals and then to choose a passphrase. After `open` succeeds, `lsblk` shows a `crypt` device under `vdb1`.

Look at the header and keyslots, and take a header backup:

```bash
sudo cryptsetup luksDump /dev/vdb1
sudo cryptsetup luksHeaderBackup /dev/vdb1 --header-backup-file /root/vdb1-luks-header.img
```

The dump lists the version and each keyslot in use. Copy the backup file off the server, because a copy on the same disk is useless if the disk fails.

Add a second passphrase, for example a recovery passphrase kept in a safe place:

```bash
sudo cryptsetup luksAddKey /dev/vdb1
```

Make the volume available at boot. Use the UUID of the LUKS device (`sudo blkid /dev/vdb1`):

```text
# /etc/crypttab
hrdata  UUID=<uuid-of-/dev/vdb1>  none  luks

# /etc/fstab
/dev/mapper/hrdata  /srv/hr  ext4  defaults  0  2
```

Close the volume when you are finished with it:

```bash
sudo umount /srv/hr
sudo cryptsetup close hrdata
```

### Common mistakes

- Running `luksFormat` on the wrong device. Check `lsblk` and `blkid` twice.
- Never backing up the LUKS header, or keeping the only copy on the encrypted volume itself.
- Adding the `/etc/fstab` line without the matching `/etc/crypttab` line, so the mount fails at boot. Test with `sudo mount -a` after opening the volume, and reboot a test machine before relying on it.
- Putting a passphrase in a script or a world-readable key file.
- Forgetting that the passphrase is the only way in. A lost passphrase with no other keyslot means lost data.

### Key ideas

- LUKS encrypts a block device below the filesystem; you use it through a mapper device.
- The header holds keyslots, each protecting a copy of the master key, so slots can be added or removed without re-encrypting.
- `luksFormat` destroys existing data; a lost or damaged header with no backup loses the data permanently.
- `/etc/crypttab` opens the volume at boot and `/etc/fstab` mounts it.
- Unattended boot needs a key file, a network key service or a TPM, each with trade-offs.

### Key terms

- **LUKS**: the standard Linux disk encryption format.
- **cryptsetup**: the command that creates, opens and manages LUKS volumes.
- **Keyslot**: a header entry that unlocks the master key with a passphrase or key file.
- **Mapper device**: the decrypted view at `/dev/mapper/<name>`.
- **/etc/crypttab**: the file that lists encrypted devices to open at boot.

## Lesson 3: GPG for files and signatures

Disk encryption protects a whole volume, but sometimes you need to protect one file. The payroll spreadsheet from Northwind Books has to be emailed to an outside accountant. The nightly backup is copied to another site. And before you install a downloaded package, you want to be sure it really came from its publisher and was not altered on the way. GnuPG, run as `gpg`, handles all three. After this lesson you will be able to encrypt and decrypt files, sign them, verify signatures, and manage your keys safely.

### Two ways to encrypt a file

`gpg` offers two methods. **Symmetric encryption** uses only a passphrase: `gpg --symmetric` asks for one, encrypts the file with it, and anyone who knows the passphrase can decrypt. It suits a backup you will restore yourself, and the difficulty is the same as in any symmetric scheme: you must share the passphrase safely.

**Public-key encryption** avoids that. You encrypt for a named recipient using their public key, with `--encrypt --recipient`, and only the holder of the matching private key can decrypt. The accountant sends you their public key once, you import it, and from then on you can send encrypted files without sharing any secret. The reverse is true too: your colleagues need your public key to send to you.

### Signatures: proving who and that nothing changed

Encryption hides content. A **signature** answers different questions: who produced this file, and has it changed since? You sign with your private key, producing a small block of data computed from the file's hash. Anyone holding your public key can verify the signature. If one byte of the file changes, the check fails. A signature does not hide the content, so a signed file can still be read by anyone, and you can both sign and encrypt when you need both.

Most downloads are signed with a **detached signature**, which is a separate file such as `backup.tar.gz.asc` that sits beside the file and leaves the original unchanged. The `--armor` option writes it as readable text instead of binary. You verify by naming both the signature and the file. Software repositories use the same idea: the package manager checks each package's signature against keys you chose to trust, which is how `apt` and `dnf` know a package came from your distribution.

### Keys, fingerprints and trust

A key pair lives in a **keyring** under `~/.gnupg/`, a directory that should be readable only by you. Each key has a **fingerprint**, a long hash that identifies it exactly. Fingerprints exist because a public key you have just downloaded could have been swapped by an attacker. Before you trust a key, compare its fingerprint with one you obtained by a second route, for example the publisher's website over HTTPS or a phone call to the person. Only then should you use it to encrypt to or to verify signatures.

Be precise about what "Good signature" means. It proves that the file matches the key that signed it. It does not prove that the key belongs to a person you should trust, unless you verified the fingerprint. That check is the part people skip.

### Using GPG for backups and downloads

Two everyday uses show how the pieces fit together. For a backup copied to another site, you could encrypt the archive for a public key whose private half is kept offline by two trusted people. The backup job needs only the public key, so a thief who breaks into the backup server finds nothing they can decrypt. When you restore, you bring the private key out of storage. That is better than putting a passphrase in a script, because the secret never sits on the machine that runs unattended.

For a download, a project usually publishes the file, a signature and the key's fingerprint. You import the key, check the fingerprint against the one on the project's HTTPS site, then run `gpg --verify` on the signature and the file. If it reports a good signature from that key, the file is what the publisher released, even if you fetched it from a mirror you do not control. If it reports a bad signature, delete the file and do not install it.

### Losing a key

If you lose the private key or its passphrase, every file encrypted for it is lost for good, so back up the key in a safe place. If the key is stolen, you need to tell people to stop trusting it. That is the job of a **revocation certificate**, a small file that marks the key as no longer valid. Create one when you make the key and store it somewhere safe, because you may need it exactly when you no longer have access to the original key. Publish it and recipients' tools will stop accepting the key.

### In practice

Create a key pair, list keys and see a fingerprint:

```bash
gpg --full-generate-key
gpg --list-keys
gpg --fingerprint admin@example.com
```

The first command asks for the key type, size, expiry, your name and email, and a passphrase. The last prints the fingerprint to compare with other sources.

Encrypt a file with a passphrase, and decrypt it again:

```bash
gpg --symmetric --output payroll.csv.gpg payroll.csv
gpg --output payroll.csv --decrypt payroll.csv.gpg
```

Encrypt for another person after importing their public key:

```bash
gpg --import colleague-public.asc
gpg --encrypt --recipient colleague@example.com --output report.pdf.gpg report.pdf
```

Export your public key so others can verify your signatures, and create a revocation certificate:

```bash
gpg --armor --export admin@example.com > admin-public.asc
gpg --output admin-revoke.asc --gen-revoke admin@example.com
```

Sign a file and verify the signature:

```bash
gpg --detach-sign --armor backup.tar.gz
gpg --verify backup.tar.gz.asc backup.tar.gz
```

Verification prints "Good signature from" followed by the key's identity, or "BAD signature" if the file or the signature changed.

### Common mistakes

- Importing a public key and trusting it without checking the fingerprint.
- Deleting the plain-text original too early, or not at all. Confirm the encrypted copy decrypts, and remember that deleting a file with `rm` does not erase it from the disk.
- Losing the private key or its passphrase, which makes every file encrypted for it unrecoverable.
- Sending the private key, not the public key, to a colleague.
- Reading "Good signature" as proof the key belongs to a trusted person. It proves only that the file matches the key that signed it.

### Key ideas

- `gpg` encrypts with a passphrase (symmetric) or for a recipient's public key.
- A signature proves origin and integrity but does not hide content; a detached signature lives in its own file.
- Verify a public key's fingerprint through another channel before trusting it.
- Back up your private key and create a revocation certificate when you create the key.

### Key terms

- **GPG / GnuPG**: the OpenPGP tool for encryption and signing.
- **Public key / private key**: the shareable and secret halves of a key pair.
- **Fingerprint**: a short hash that identifies a key, used to confirm it.
- **Detached signature**: a signature stored in its own file.
- **Revocation certificate**: a file that marks a key as no longer valid.

## Lesson 4: Creating and inspecting certificates with openssl

When you open `https://intranet.northwind.example` and the browser shows a padlock, a quiet check has taken place: the server proved it really is `intranet.northwind.example` and not an impostor. The proof is a **certificate**. When that check fails, users see a warning page, and the administrator is the one who must work out why. After this lesson you will understand what a certificate contains and how trust passes along a chain, and you will be able to use `openssl` to read certificates, request new ones, and find out why a certificate is rejected.

### What a certificate is and why it needs a CA

Public-key encryption has a gap. If a server sends you its public key, how do you know it belongs to the real intranet and not to an attacker sitting between you? A **certificate** closes the gap. It is a small signed document that binds a public key to a name, such as `www.example.com`, with start and end dates. It is signed by a **certificate authority** (CA), an organisation that clients already trust. Your operating system and browser ship with a list of trusted CAs. If the signature is valid and the name matches the one you asked for, the client accepts that the public key belongs to the named server and uses it to set up the encrypted session.

A server therefore needs two things: a **private key**, which never leaves the server, and a **certificate** that contains the matching public key.

### The chain of trust

Root CAs rarely sign server certificates directly. They sign **intermediate certificates**, and the intermediates sign the certificates for servers. Together these form a **chain**: your certificate, then the intermediate that signed it, then the trusted root. The client has the root already, so the server must send everything between. A missing intermediate is a classic cause of errors on some clients but not others, because some clients have cached the intermediate from another site and some have not. The fix is to configure the server with the full chain file, not only its own certificate.

### Asking for a certificate

To get a certificate you create a **certificate signing request** (CSR). The CSR contains your public key and the names you want, and is signed with your private key to show you own it. You send the CSR to the CA, which checks that you control the names and returns a signed certificate. The private key is created on the server and never sent anywhere, which is why a CA never needs to see it.

Name matching deserves care. Modern clients check the host name you typed against the **Subject Alternative Name** (SAN) list in the certificate and ignore the older Common Name field when a SAN exists. So include every name users will use, for example both `www.example.com` and `example.com`. Leaving one out gives a name-mismatch error for that name only.

### Why a certificate is rejected

When a client rejects a certificate, the cause is almost always one of four things, and knowing them tells you what to inspect first. The certificate may have **expired**, so check the dates. The **name** you typed may not be in the SAN list, so check the names. The **chain** may be incomplete, so check that the server sends its intermediates. Or the CA may be **unknown** to the client, which is what happens with self-signed and internal CAs. The client's error message usually says which, and `openssl s_client` against the server shows exactly what is being presented so you can compare with what the client expects. Work through them in that order before you suspect anything unusual.

### Self-signed certificates and dates

A **self-signed** certificate is signed by its own key instead of a CA's. It encrypts traffic just as well, but clients have no reason to trust it, so they show a warning unless you add it to their trusted list. That makes it suitable for tests and labs, and wrong for a public website. Each certificate also has a **not before** and a **not after** date, and after the end date clients refuse it. Checking dates is a routine part of the job, and Lesson 5 turns it into a process.

### Where files live and who may read them

The private key file must be readable only by the account that needs it, typically root, because anyone who reads it can impersonate your server. By convention on RHEL-family systems, certificates sit in `/etc/pki/tls/certs` and keys in `/etc/pki/tls/private`, and on Debian and Ubuntu certificates sit in `/etc/ssl/certs` and keys in `/etc/ssl/private`. Services such as nginx and Apache are told the paths in their configuration, and they need a reload after a certificate changes, because they read the files only at start or reload.

### In practice

Read a certificate file: who it is for, who issued it, its dates and its names:

```bash
openssl x509 -in server.crt -noout -subject -issuer -dates
openssl x509 -in server.crt -noout -ext subjectAltName
```

`-noout` stops `openssl` printing the encoded certificate again, and the other options choose which fields to display.

Check what a live server presents:

```bash
openssl s_client -connect www.example.com:443 -servername www.example.com </dev/null 2>/dev/null \
  | openssl x509 -noout -subject -enddate
```

`s_client` opens a TLS connection like a client. `-servername` sends the host name so a server hosting several sites returns the right certificate, and `</dev/null` ends the session at once.

Test whether a certificate expires within 30 days (2,592,000 seconds). The command prints a message and exits with status 1 if it will:

```bash
openssl x509 -in server.crt -noout -checkend 2592000
```

Create a private key and a CSR with a SAN to send to the CA:

```bash
openssl req -new -newkey rsa:2048 -noenc \
  -keyout www.key -out www.csr \
  -subj "/CN=www.example.com" \
  -addext "subjectAltName=DNS:www.example.com,DNS:example.com"
chmod 600 www.key
```

`-newkey rsa:2048` makes a new key, `-noenc` leaves the key file unencrypted so a service can start without a passphrase (which is why `chmod 600` matters). OpenSSL 3.0 and later spell it `-noenc`; the older `-nodes` still works but is deprecated, and OpenSSL 1.1.1, found on older releases such as RHEL 8, knows only `-nodes`, and `-addext` adds the SAN list.

Create a self-signed certificate for a lab:

```bash
openssl req -x509 -newkey rsa:2048 -noenc -days 365 \
  -keyout lab.key -out lab.crt -subj "/CN=lab.example.com" \
  -addext "subjectAltName=DNS:lab.example.com"
```

Check that a key matches a certificate by comparing their public keys, then check the certificate against its CA:

```bash
openssl x509 -in server.crt -noout -pubkey | sha256sum
openssl pkey -in server.key -pubout | sha256sum
openssl verify -CAfile ca-chain.pem server.crt
```

The two checksums must be identical. `openssl verify` prints `server.crt: OK` when the chain is valid.

After installing a renewed certificate, test the web server configuration and reload it. For nginx:

```bash
sudo nginx -t && sudo systemctl reload nginx
```

### Common mistakes

- Renewing the certificate but not reloading the service, so the old certificate is still served.
- Installing a certificate with the wrong key. The two sums above must be identical.
- Leaving out the intermediate certificate, so some clients show an error.
- Leaving a private key with mode 644, or emailing it.
- Putting only the main name in the request and leaving out the `www` or alternative names.

### Key ideas

- A certificate binds a public key to a name and is signed by a CA the client trusts.
- The server needs its private key and certificate, and must send the intermediates too.
- A CSR carries the public key and names to the CA; the private key stays on the server.
- Clients match names against the SAN list, so list every name.
- Self-signed certificates encrypt but are not trusted by default.
- `openssl x509`, `s_client`, `req` and `verify` read, test, request and check certificates.

### Key terms

- **Certificate**: a signed document that links a public key to a name.
- **CA**: a certificate authority that signs certificates.
- **CSR**: certificate signing request, the file you send to a CA.
- **SAN**: Subject Alternative Name, the list of names a certificate is valid for.
- **Chain**: your certificate plus the intermediates up to a trusted root.
- **Self-signed**: signed with its own key, not trusted by default.

## Lesson 5: Key and certificate lifecycle

Most certificate outages are not attacks. They happen on an ordinary morning when a certificate that was issued a year ago reaches its end date, the website starts showing a warning, and the one person who knew how to renew it left months ago. Keys and certificates are not set-and-forget: each is created, deployed, watched, renewed and eventually retired. After this lesson you will be able to describe that lifecycle, set up expiry monitoring and automated renewal, compare how SSH and TLS establish trust, and know what to do when a key must be replaced or withdrawn.

### The stages of a key's life

Every key and certificate passes through the same stages. You **generate** the key, normally on the server that will use it. You **request or issue** the certificate. You **install** it with the right permissions and tell the service to load it. You **monitor** its end date. You **renew** it before that date. And when it is no longer needed, or may have been exposed, you **revoke or remove** it. The stage that causes the most trouble is the one between installing and renewing, because nothing visibly happens for a year and then everything depends on it. Treat the end date as work to schedule, not as a surprise.

Keep an inventory with one line for each certificate, key and encrypted volume: what it protects, who owns it, where the key is stored, when it expires and how to renew it. Without owners and dates, nobody notices until users complain.

### How SSH and TLS decide whom to trust

Both protocols use asymmetric keys to start the session and symmetric encryption for the data, but they build trust differently. SSH has no certificate authorities by default. The first time you connect to a server, your client shows the server's host key fingerprint and asks you to accept it, then records it in `~/.ssh/known_hosts`. On later connections the client compares the key, and if it has changed it prints a loud warning, because that is exactly what a man-in-the-middle attack looks like. TLS instead relies on CAs: the client trusts the CA, and the CA vouches for the server's name, so you never see a prompt. Knowing this tells you what to do with each warning. An SSH "host key changed" message needs an explanation, such as a rebuilt server, before you connect. A TLS certificate error usually means the certificate is expired, mismatched or missing its chain.

### Short lifetimes and automation

The longer a certificate lives, the more time a leaked key can be misused and the more likely a renewal is forgotten. The industry has moved towards short lifetimes and automatic renewal. Let's Encrypt, a free CA, issues certificates valid for 90 days at the time of writing and recommends renewing them about every 60 days. It has announced that its default lifetime will shrink, to 64 days from February 2027 and 45 days from February 2028, which makes manual renewal impractical. The ACME protocol and clients such as `certbot` solve this: certbot proves you control the domain, fetches the certificate, installs it and renews on a schedule, run by a systemd timer or cron job. Automation removes the person who forgets, although you still need to confirm that the renewed certificate is the one the service serves, which means the service must reload.

### Monitoring expiry

Automation can fail quietly, so monitor from outside. The simplest check is `openssl x509 -checkend`, which exits with status 1 if a certificate will expire within a given number of seconds. A monitoring system can run it, or run `s_client` against the live service so it checks what users actually receive, and alert well before expiry, for example at 30 days and again at 7. Monitoring the live service also catches the case where a renewal succeeded on disk but the service never reloaded.

### Protecting, rotating and revoking

Private keys and LUKS passphrases belong in a password manager or secrets vault, not in scripts, tickets or chat messages. Limit who can read them and keep backups encrypted. **Rotation** means replacing a key on a schedule, and also straight away when someone with access leaves or a key may have leaked. Reusing one key for years across many servers means a single leak exposes everything.

Withdrawing a key depends on the type. For SSH, remove the public key from `authorized_keys`. For a LUKS volume, remove or change the keyslot with `cryptsetup luksRemoveKey` or `luksChangeKey`, but only after another working slot exists. For a TLS certificate, ask the CA to **revoke** it and issue a new one with a new key. Revocation declares a certificate invalid before its end date. Be aware that clients do not always check revocation, so the real protection is short lifetimes and replacing the key.

### In practice

List a server's certificates and report those ending within 30 days with a small loop:

```bash
for f in /etc/pki/tls/certs/*.crt; do
  openssl x509 -in "$f" -noout -checkend 2592000 >/dev/null \
    || echo "Expires within 30 days: $f"
done
```

`-checkend` returns success if the certificate is still valid after the time given, so the `||` runs the message only for those that will expire.

With certbot, see what is managed and test a renewal without changing anything:

```bash
sudo certbot certificates
sudo certbot renew --dry-run
systemctl list-timers | grep -i certbot
```

The first lists each certificate and its expiry, the second simulates a renewal against the test servers, and the third confirms a timer will run the renewals.

Check the SSH host key fingerprint a server presents, and what your client has recorded:

```bash
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
ssh-keygen -F server.example.com
```

If the fingerprint from the first command, run on the server, matches what your client recorded, you are talking to the same host.

### Common mistakes

- Treating the date on the certificate as someone else's job, and finding out when users report errors.
- Letting a renewal job run but never testing that the service reloads and serves the new certificate.
- Ignoring an SSH "host key changed" warning instead of finding out why it changed.
- Reusing the same key for years across servers, so one leak exposes everything.
- Keeping the LUKS passphrase only in the head of one person.

### Key ideas

- Keys and certificates are generated, installed, monitored, renewed and revoked; keep an inventory with owners and dates.
- SSH trusts a host key on first use and warns when it changes; TLS trusts a CA that vouches for the name.
- Short lifetimes and automatic renewal, for example certbot, prevent forgotten renewals.
- Monitor expiry from outside against the live service.
- Keep secrets in a vault, rotate keys, and replace them straight away after exposure.

### Key terms

- **Key lifecycle**: generate, deploy, monitor, renew, revoke and retire.
- **known_hosts**: the file where SSH remembers the host keys of servers.
- **Revocation**: declaring a key or certificate invalid before its end date.
- **Rotation**: replacing a key with a new one on a schedule or after exposure.
- **Secrets vault**: a controlled store for passphrases, keys and tokens.

## Lesson 6: Network-bound disk encryption, TPM2 unlock and an internal CA with mTLS

An encrypted disk is only useful if the server can still start when nobody is there to type the passphrase. At 3 a.m. after a power cut, a server in a locked data centre that waits at a passphrase prompt is an outage. The lazy answer is to store the key on the same machine, which defeats the encryption. This lesson covers two better ways to unlock volumes automatically, and then shows how a small internal certificate authority lets two services prove who they are to each other. Before you start, you should know LUKS keyslots (Lesson 2) and how certificates and CAs work (Lessons 4 and 5).

### Unlocking automatically with Clevis

**Clevis** is a framework that adds an automatic way to unlock a LUKS volume. It works through small plug-ins called **pins**. Binding a volume to a pin adds a new keyslot: Clevis generates a new key, locks it with the pin's method, stores the result in the LUKS header, and enables that key for the volume. Your original passphrase stays in its own slot. This matters because it is your recovery path, and you should never remove it.

When the machine boots, Clevis asks the pin to produce the key. If the pin's condition is met, the volume unlocks with no one present. If not, the system falls back to asking for the passphrase.

### Network-bound disk encryption with Tang

The **Tang** pin implements **network-bound disk encryption** (NBDE). The idea is that the disk unlocks only while the server can reach a **Tang server** on your trusted network. Tang is a small service that takes part in a key exchange with the client. It never learns the disk's key and it stores no secrets for each client. So if someone steals the disk, or the whole server, and takes it to another network, the Tang server is unreachable and the data stays locked. In your data centre, the machine reaches Tang during boot and unlocks by itself.

For this to work during boot, before the real system is running, the early boot environment (the initramfs) must contain Clevis and bring up the network. On RHEL this means installing the `clevis-dracut` package and regenerating the initramfs with `dracut`, and adding `rd.neednet=1` to the kernel command line. On Ubuntu the package is `clevis-initramfs`. In `/etc/crypttab`, mark the entry `_netdev` where the network is required. The Tang server should itself be on a protected network, and not on the same host as the machines it unlocks, or the protection collapses.

### Unlocking with the TPM2 chip

A **TPM2** (Trusted Platform Module) is a hardware chip that can store keys and record measurements of how the machine booted. Those measurements are kept in **PCRs** (Platform Configuration Registers), for instance PCR 7 which reflects the Secure Boot state. The TPM2 pin seals the key so that the TPM releases it only when the chosen PCR values match those recorded when you bound it. The disk then unlocks only on that machine, in the expected boot state. If someone moves the disk to another computer, or tampers with the boot chain, the values differ and unlocking fails. The `systemd-cryptenroll` tool offers the same idea as part of systemd.

The trade-off is brittleness. If you bind to PCRs that change with every firmware or kernel update, the next update changes the values, auto-unlock stops, and someone has to enter the passphrase and bind again. Pick PCRs deliberately, and test an update on a spare machine before relying on it.

### An internal CA and mutual TLS

The second half of this lesson is about identity between your own services. An **internal CA** is a certificate authority you run for yourself. Its certificate, the **trust anchor**, is distributed to your machines so they trust anything it signs. It can sign certificates for servers, and also for clients.

**mTLS** (mutual TLS) is ordinary TLS with one addition: both sides present a certificate. The server proves its name as usual, and the client also proves who it is. A reporting job calling an internal application can authenticate with its certificate instead of a password that must be stored somewhere. It is common between internal services and for admin tools.

All of this depends on one secret. Whoever holds the CA's private key can create certificates your machines will trust, so protect it above everything else: encrypt it with a passphrase, keep it offline or on a locked-down host, and issue certificates with sensible, short lifetimes and a plan for renewal.

### In practice

Bind a LUKS volume to a Tang server (you are asked to confirm the server's key thumbprint, then for an existing passphrase), and list the bindings:

```bash
sudo clevis luks bind -d /dev/sdb1 tang '{"url":"http://tang.example.com"}'
sudo clevis luks list -d /dev/sdb1
```

Compare the thumbprint shown with the output of `tang-show-keys` on the Tang server before you accept it, so you bind to the real one.

Bind to the TPM2 instead:

```bash
sudo clevis luks bind -d /dev/sda3 tpm2 '{"pcr_ids":"7"}'
```

See the key slots, and prove your passphrase still works as the fallback:

```bash
sudo cryptsetup luksDump /dev/sdb1
```

Create a small internal CA and sign a client certificate. Keep `ca.key` offline or tightly locked down:

```bash
openssl genrsa -aes256 -out ca.key 4096
openssl req -x509 -new -key ca.key -sha256 -days 3650 -subj "/CN=Example Internal CA" -out ca.crt

openssl genrsa -out client.key 2048
openssl req -new -key client.key -subj "/CN=report-job" -out client.csr
printf 'extendedKeyUsage=clientAuth\n' > client.ext
openssl x509 -req -in client.csr -CA ca.crt -CAkey ca.key -CAcreateserial -days 365 -sha256 -extfile client.ext -out client.crt
openssl verify -CAfile ca.crt client.crt
```

The first two commands create the CA key (asking for a passphrase) and its self-signed certificate. The rest create a client key and CSR, then sign it with the CA; `extendedKeyUsage=clientAuth` marks the certificate as valid for client authentication.

Make an nginx server demand a client certificate signed by that CA:

```nginx
ssl_client_certificate /etc/nginx/internal-ca.crt;
ssl_verify_client on;
```

Test from a client. Without a certificate, nginx refuses with `400 No required SSL certificate was sent`:

```bash
curl --cacert ca.crt --cert client.crt --key client.key https://app01.example.com/
```

### Common mistakes

- Removing the passphrase slot after adding Clevis, then losing the Tang server or TPM state and locking the data forever.
- Running Tang on the same network segment, or even the same host, as the encrypted servers it protects.
- Binding to TPM PCRs that change with every firmware or kernel update, so the next update stops auto-unlock.
- Leaving the CA private key on a normal server, unencrypted.
- Issuing long-lived certificates with no plan to renew or revoke them.

### Key ideas

- Clevis adds an automatic unlock keyslot; keep the original passphrase as the recovery path.
- Tang unlocks only while a trusted server is reachable, so a stolen machine stays locked.
- TPM2 unlocks only on the same machine in the expected boot state, chosen through PCRs.
- Early boot needs Clevis in the initramfs, and Tang needs network access.
- An internal CA signs certificates for your own servers and clients; mTLS makes both sides prove identity.
- The CA private key is the most sensitive secret in the design.

### Key terms

- **NBDE**: network-bound disk encryption, unlocking a disk only when a trusted server is reachable.
- **Clevis / Tang**: the client framework and the key server used for NBDE.
- **TPM2**: the hardware chip that stores keys and boot measurements.
- **PCR**: a TPM register holding a measurement of boot state.
- **mTLS**: TLS where both client and server present certificates.
