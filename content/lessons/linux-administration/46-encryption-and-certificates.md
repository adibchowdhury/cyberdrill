# Module 46: Encryption and Certificates

Encryption turns readable data into data that is useless without a key. On a Linux server you meet it in three places: disks and files that must stay private when nobody is logged in, connections that cross a network, and the certificates that let a client trust a server. This module covers the vocabulary, LUKS disk encryption, GnuPG (GPG) for files and signatures, certificates with `openssl`, and the habits that keep keys and certificates from becoming the cause of an outage.

## Lesson 1: Encryption at rest and in transit

Before choosing a tool, decide which problem you are solving. Data can be exposed while it is stored or while it moves.

### Key ideas
- **Encryption at rest** protects stored data. If a disk, a backup tape or a virtual machine image is stolen or copied, the data stays unreadable without the key. The common Linux tool for whole volumes is **LUKS**; for single files it is **GPG**.
- **Encryption in transit** protects data on the network. **TLS** protects HTTPS, mail and many other services. **SSH** protects remote shells and file copies. VPNs such as WireGuard and IPsec protect whole network links.
- **Symmetric encryption** uses one secret key to lock and unlock. It is fast and is used for the bulk of the data. **Asymmetric encryption** uses a key pair: a **public key** you can share and a **private key** you never share. It is slower and is used to exchange secrets, prove identity and sign.
- Real systems combine both. TLS and SSH use asymmetric cryptography to agree on a temporary session key, then use fast symmetric encryption for the data.
- A **hash** is a fixed-size fingerprint of data. It is not encryption, because you cannot turn it back into the data. Hashes check integrity (`sha256sum`) and are part of signatures.
- Disk encryption protects a machine that is switched off or a disk that is removed. Once the volume is unlocked and mounted, any process allowed to read the files can read them. It does not replace permissions, backups or network protection.
- Encryption moves the problem to key management. A strong cipher with a weak or lost passphrase gives no protection or no data.

### In practice
- Ask two questions for each piece of data: where does it sit (disk, backup, laptop, cloud volume), and where does it travel (browser to web server, server to database, site to site)?
- Check that a service really uses TLS from the command line:

```bash
curl -vI https://www.example.com 2>&1 | grep -E 'SSL connection|subject:|expire date'
```

- Compare a downloaded file with the checksum the publisher lists:

```bash
sha256sum ubuntu-24.04-live-server-amd64.iso
```

- Look at which block devices are already encrypted. A `crypt` entry in the TYPE column is a LUKS mapping:

```bash
lsblk -o NAME,TYPE,FSTYPE,MOUNTPOINTS
```

### Common mistakes
- Encrypting a disk and assuming the data is safe while the server is running and the volume is unlocked.
- Using plain HTTP, FTP or Telnet for anything that carries passwords or personal data.
- Confusing a hash with encryption, or "encoded" with "encrypted". Base64 is an encoding and gives no secrecy.
- Storing the key on the same disk as the data it protects.

### Key terms
- **Encryption at rest / in transit**: protection of stored data, protection of data on the network.
- **Symmetric / asymmetric**: one shared key, or a public and private key pair.
- **Public key / private key**: the part you share, and the part you keep secret.
- **Hash**: a fixed-size fingerprint of data that cannot be reversed.
- **TLS**: Transport Layer Security, the protocol behind HTTPS.

## Lesson 2: Disk encryption with LUKS

LUKS (Linux Unified Key Setup) is the standard for encrypting block devices on Linux. It is managed with `cryptsetup` and works below the filesystem, so everything written to the device is encrypted.

### Key ideas
- LUKS stores a header at the start of the device. The header holds **keyslots**: each keyslot holds a copy of the real **master key**, protected by one passphrase or key file. Several people or methods can unlock the same volume, and you can remove one without re-encrypting the data.
- The device is opened with `cryptsetup open`, which creates a decrypted mapping at `/dev/mapper/<name>`. You put a filesystem on the mapping, not on the raw device, and you mount that.
- `cryptsetup luksFormat` **destroys** whatever is on the device. Use it only on a new or empty partition or logical volume.
- If the header is damaged or overwritten and you have no copy, the data is gone for good, even with the right passphrase. Back up the header and store the copy away from the server.
- Current `cryptsetup` creates LUKS2 volumes by default. The usual cipher is AES in XTS mode (`aes-xts-plain64`). The defaults are good; do not tune them without a reason.
- To unlock a volume at boot, list it in `/etc/crypttab` (name, device, key file or `none`, options). With `none` the system asks for the passphrase at the console. Then `/etc/fstab` mounts the mapping like any other filesystem. A server that must start unattended needs a key file, a network key service or a TPM-based setup, and each has a trade-off.

### In practice
- Encrypt a new partition, open it, create a filesystem and mount it. The device name here is an example; confirm yours with `lsblk` first:

```bash
sudo cryptsetup luksFormat /dev/vdb1
sudo cryptsetup open /dev/vdb1 hrdata
sudo mkfs.ext4 /dev/mapper/hrdata
sudo mkdir -p /srv/hr
sudo mount /dev/mapper/hrdata /srv/hr
```

- Look at the header and keyslots, and take a header backup:

```bash
sudo cryptsetup luksDump /dev/vdb1
sudo cryptsetup luksHeaderBackup /dev/vdb1 --header-backup-file /root/vdb1-luks-header.img
```

- Add a second passphrase, for example a recovery passphrase kept in a safe place:

```bash
sudo cryptsetup luksAddKey /dev/vdb1
```

- Make the volume available at boot. Use the UUID of the LUKS device (`sudo blkid /dev/vdb1`):

```text
# /etc/crypttab
hrdata  UUID=<uuid-of-/dev/vdb1>  none  luks

# /etc/fstab
/dev/mapper/hrdata  /srv/hr  ext4  defaults  0  2
```

- Close the volume when you are finished with it:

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

### Key terms
- **LUKS**: the standard Linux disk encryption format.
- **cryptsetup**: the command that creates, opens and manages LUKS volumes.
- **Keyslot**: a header entry that unlocks the master key with a passphrase or key file.
- **Mapper device**: the decrypted view at `/dev/mapper/<name>`.
- **/etc/crypttab**: the file that lists encrypted devices to open at boot.

## Lesson 3: GPG for files and signatures

GnuPG (`gpg`) encrypts and signs individual files and messages. Administrators use it to protect a file before sending it, to protect a backup, and to check that a downloaded package or file really comes from its publisher.

### Key ideas
- `gpg` can do **symmetric** encryption with a passphrase (`--symmetric`) or **public-key** encryption for a named recipient (`--encrypt --recipient`). Only the holder of the matching private key can decrypt.
- A **signature** proves who produced a file and that it has not changed. You sign with your private key and anyone with your public key can verify. A signature does not hide the content.
- A **detached signature** is a separate file, such as `file.tar.gz.sig` or `.asc`, so the original file stays unchanged.
- A key pair is identified by a **fingerprint**. Before trusting a public key you have imported, check its fingerprint through a second channel, such as the publisher's website or a phone call. Software repositories use the same idea: the package manager checks signatures against keys you chose to trust.
- A **revocation certificate** lets you declare a key unusable if the private key is lost or stolen. Generate one when you create the key and store it safely.
- Keys live in your home directory, in `~/.gnupg/`, which should be readable only by you.

### In practice
- Create a key pair, list keys and see a fingerprint:

```bash
gpg --full-generate-key
gpg --list-keys
gpg --fingerprint admin@example.com
```

- Encrypt a file with a passphrase, and decrypt it again:

```bash
gpg --symmetric --output payroll.csv.gpg payroll.csv
gpg --output payroll.csv --decrypt payroll.csv.gpg
```

- Encrypt for another person after importing their public key:

```bash
gpg --import colleague-public.asc
gpg --encrypt --recipient colleague@example.com --output report.pdf.gpg report.pdf
```

- Export your public key so others can verify your signatures, and create a revocation certificate:

```bash
gpg --armor --export admin@example.com > admin-public.asc
gpg --output admin-revoke.asc --gen-revoke admin@example.com
```

- Sign a file and verify the signature:

```bash
gpg --detach-sign --armor backup.tar.gz
gpg --verify backup.tar.gz.asc backup.tar.gz
```

### Common mistakes
- Importing a public key and trusting it without checking the fingerprint.
- Deleting the plain-text original too early, or not at all. Confirm the encrypted copy decrypts, and remember that deleting a file with `rm` does not erase it from the disk.
- Losing the private key or its passphrase, which makes every file encrypted for it unrecoverable.
- Sending the private key, not the public key, to a colleague.
- Reading "Good signature" as proof the key belongs to a trusted person. It proves only that the file matches the key that signed it.

### Key terms
- **GPG / GnuPG**: the OpenPGP tool for encryption and signing.
- **Public key / private key**: the shareable and secret halves of a key pair.
- **Fingerprint**: a short hash that identifies a key, used to confirm it.
- **Detached signature**: a signature stored in its own file.
- **Revocation certificate**: a file that marks a key as no longer valid.

## Lesson 4: Creating and inspecting certificates with openssl

A TLS **certificate** binds a public key to a name, such as `www.example.com`, and is signed by a **certificate authority** (CA) that clients already trust. `openssl` creates, reads and checks them. It is the tool you reach for when a site shows a certificate warning.

### Key ideas
- A server needs two things: a **private key** and a **certificate** that contains the matching public key. Many servers also need the **intermediate certificates** that connect your certificate to a trusted root. Together these form the **chain**; a missing intermediate is a common cause of errors on some clients but not others.
- To get a certificate from a CA you create a **certificate signing request** (CSR). The CSR contains the public key and the requested names, and is signed by the private key. The private key never leaves the server.
- Modern clients match the name against the **Subject Alternative Name** (SAN) list, not the old Common Name field. Always include every host name in the SAN.
- A **self-signed** certificate is signed by its own key. It encrypts traffic, but clients do not trust it unless you add it as trusted. Use it for tests and labs, not for public sites.
- A certificate has a **not before** and a **not after** date. After the end date clients refuse it. Checking dates is a routine administrator job.
- The private key file must be readable only by the user that needs it, typically root. By convention certificates sit in `/etc/pki/tls/certs` and keys in `/etc/pki/tls/private` on RHEL-family systems, and in `/etc/ssl/certs` and `/etc/ssl/private` on Debian and Ubuntu.

### In practice
- Read a certificate file: who it is for, who issued it and its dates.

```bash
openssl x509 -in server.crt -noout -subject -issuer -dates
openssl x509 -in server.crt -noout -ext subjectAltName
```

- Check what a live server presents:

```bash
openssl s_client -connect www.example.com:443 -servername www.example.com </dev/null 2>/dev/null \
  | openssl x509 -noout -subject -enddate
```

- Test whether a certificate expires within 30 days (2,592,000 seconds). The command prints a message and exits with status 1 if it will:

```bash
openssl x509 -in server.crt -noout -checkend 2592000
```

- Create a private key and a CSR with a SAN to send to the CA:

```bash
openssl req -new -newkey rsa:2048 -nodes \
  -keyout www.key -out www.csr \
  -subj "/CN=www.example.com" \
  -addext "subjectAltName=DNS:www.example.com,DNS:example.com"
chmod 600 www.key
```

- Create a self-signed certificate for a lab:

```bash
openssl req -x509 -newkey rsa:2048 -nodes -days 365 \
  -keyout lab.key -out lab.crt -subj "/CN=lab.example.com" \
  -addext "subjectAltName=DNS:lab.example.com"
```

- Check that a key matches a certificate by comparing their public keys, then check the certificate against its CA:

```bash
openssl x509 -in server.crt -noout -pubkey | sha256sum
openssl pkey -in server.key -pubout | sha256sum
openssl verify -CAfile ca-chain.pem server.crt
```

- After installing a renewed certificate, test the web server configuration and reload it. For nginx:

```bash
sudo nginx -t && sudo systemctl reload nginx
```

### Common mistakes
- Renewing the certificate but not reloading the service, so the old certificate is still served.
- Installing a certificate with the wrong key. The two sums above must be identical.
- Leaving out the intermediate certificate, so some clients show an error.
- Leaving a private key with mode 644, or emailing it.
- Putting only the main name in the request and leaving out the `www` or alternative names.

### Key terms
- **Certificate**: a signed document that links a public key to a name.
- **CA**: a certificate authority that signs certificates.
- **CSR**: certificate signing request, the file you send to a CA.
- **SAN**: Subject Alternative Name, the list of names a certificate is valid for.
- **Chain**: your certificate plus the intermediates up to a trusted root.
- **Self-signed**: signed with its own key, not trusted by default.

## Lesson 5: Key and certificate lifecycle

Keys and certificates are not set-and-forget. Each one is created, deployed, monitored, renewed and eventually retired. Most certificate outages come from a missed renewal, not from an attack. The same lifecycle also compares SSH and TLS, because both use keys but build trust differently.

### Key ideas
- **SSH vs TLS trust.** SSH has no CAs by default. On the first connection you accept the server's host key, and `~/.ssh/known_hosts` remembers it; a changed key triggers a warning. TLS relies on CAs: the client trusts the CA, and the CA vouches for the server's name. Both use asymmetric keys to start the session and symmetric encryption for the data.
- **Lifecycle stages:** generate the key on the server, request or issue the certificate, install it with the right permissions, monitor the expiry date, renew before it expires, and revoke or remove old keys when they are retired or may be exposed.
- **Short lifetimes help.** Certificates from automated CAs such as Let's Encrypt are valid for a short period (90 days at the time of writing) and are renewed automatically, for example with `certbot` and its scheduled renewal. Automation removes the human who forgets.
- **Monitor expiry.** Keep an inventory of certificates with owner and end date, and alert well before expiry, using a check such as `openssl x509 -checkend`.
- **Protect keys.** Private keys and LUKS passphrases belong in a password manager or secrets vault, not in a script, a ticket or a chat message. Limit who can read them and keep backups encrypted.
- **Rotate and revoke.** Replace keys on a schedule and straight away when a person with access leaves or a key may have leaked. For SSH, remove the public key from `authorized_keys`. For a LUKS volume, remove or change the keyslot with `cryptsetup luksRemoveKey` or `luksChangeKey`. For a TLS certificate, ask the CA to revoke it and issue a new one with a new key.

### In practice
- List a server's certificates and their end dates with a small loop. This sketch checks every `.crt` in a directory and reports those ending within 30 days:

```bash
for f in /etc/pki/tls/certs/*.crt; do
  openssl x509 -in "$f" -noout -checkend 2592000 >/dev/null \
    || echo "Expires within 30 days: $f"
done
```

- With certbot, see what is managed and test a renewal without changing anything:

```bash
sudo certbot certificates
sudo certbot renew --dry-run
systemctl list-timers | grep -i certbot
```

- Check the SSH host key fingerprint a server presents, and what your client has recorded:

```bash
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
ssh-keygen -F server.example.com
```

- Record each certificate, key and encrypted volume in a simple inventory: what it protects, who owns it, where the key is stored, when it expires and how to renew it.

### Common mistakes
- Treating the date on the certificate as someone else's job, and finding out when users report errors.
- Letting a renewal job run but never testing that the service reloads and serves the new certificate.
- Ignoring an SSH "host key changed" warning instead of finding out why it changed.
- Reusing the same key for years across servers, so one leak exposes everything.
- Keeping the LUKS passphrase only in the head of one person.

### Key terms
- **Key lifecycle**: generate, deploy, monitor, renew, revoke and retire.
- **known_hosts**: the file where SSH remembers the host keys of servers.
- **Revocation**: declaring a key or certificate invalid before its end date.
- **Rotation**: replacing a key with a new one on a schedule or after exposure.
- **Secrets vault**: a controlled store for passphrases, keys and tokens.

## Lesson 6: Network-bound disk encryption, TPM2 unlock and an internal CA with mTLS

An encrypted disk is only useful if the server can still start without someone typing a passphrase at 3 a.m. This lesson covers two ways to unlock volumes automatically and safely, then shows how a small internal certificate authority lets two services prove who they are to each other.

### Key ideas
- **Clevis** is a framework that unlocks LUKS volumes automatically, using a "pin". The **Tang** pin does **network-bound disk encryption (NBDE)**: the disk can be unlocked only when the server can reach a Tang server on the trusted network. Steal the disk or the whole server and take it elsewhere, and it stays locked. Tang stores no per-client secrets; it does not see your passphrase.
- The **TPM2** pin ties unlocking to the machine's Trusted Platform Module. It can be bound to **PCR** values (measurements of firmware and boot state, for example PCR 7 for Secure Boot state), so the disk unlocks only on that machine in the expected state. Systemd offers the same idea with `systemd-cryptenroll`.
- Both methods add a new **key slot** to the LUKS header. Your original passphrase stays in its own slot, and you must keep it as the recovery path. Never remove it.
- An **internal CA** is a certificate authority you run for your own services. Its certificate is the **trust anchor** you distribute to your machines. It can sign certificates for servers (**TLS**) and for clients.
- **mTLS** (mutual TLS) means both sides present a certificate: the server proves its name and the client proves who it is. It is common between internal services and for admin tools, in place of passwords.
- Protect the CA private key above everything: anyone who has it can create certificates your machines will trust.

### In practice
- Bind a LUKS volume to a Tang server (you are asked to confirm the server's key thumbprint, then for an existing passphrase), and list the bindings:

```bash
sudo clevis luks bind -d /dev/sdb1 tang '{"url":"http://tang.example.com"}'
sudo clevis luks list -d /dev/sdb1
```

Check the thumbprint against `tang-show-keys` on the Tang server. For automatic unlock at boot, the Clevis support must be in the initramfs (the `clevis-dracut` package on RHEL, `clevis-initramfs` on Ubuntu) and the entry in `/etc/crypttab` should use `_netdev` where the network is needed.
- Bind to the TPM2 instead:

```bash
sudo clevis luks bind -d /dev/sda3 tpm2 '{"pcr_ids":"7"}'
```

- See the key slots, and prove your passphrase still works as the fallback:

```bash
sudo cryptsetup luksDump /dev/sdb1
```

- Create a small internal CA and sign a client certificate. Keep `ca.key` offline or tightly locked down:

```bash
openssl genrsa -aes256 -out ca.key 4096
openssl req -x509 -new -key ca.key -sha256 -days 3650 -subj "/CN=Example Internal CA" -out ca.crt

openssl genrsa -out client.key 2048
openssl req -new -key client.key -subj "/CN=report-job" -out client.csr
printf 'extendedKeyUsage=clientAuth\n' > client.ext
openssl x509 -req -in client.csr -CA ca.crt -CAkey ca.key -CAcreateserial -days 365 -sha256 -extfile client.ext -out client.crt
openssl verify -CAfile ca.crt client.crt
```

- Make an nginx server demand a client certificate signed by that CA:

```nginx
ssl_client_certificate /etc/nginx/internal-ca.crt;
ssl_verify_client on;
```

- Test from a client. Without a certificate, nginx refuses with `400 No required SSL certificate was sent`:

```bash
curl --cacert ca.crt --cert client.crt --key client.key https://app01.example.com/
```

### Common mistakes
- Removing the passphrase slot after adding Clevis, then losing the Tang server or TPM state and locking the data forever.
- Running Tang on the same network segment, or even the same host, as the encrypted servers it protects.
- Binding to TPM PCRs that change with every firmware or kernel update, so the next update stops auto-unlock.
- Leaving the CA private key on a normal server, unencrypted.
- Issuing long-lived certificates with no plan to renew or revoke them.

### Key terms
- **NBDE**: network-bound disk encryption, unlocking a disk only when a trusted server is reachable.
- **Clevis / Tang**: the client framework and the key server used for NBDE.
- **TPM2**: the hardware chip that stores keys and boot measurements.
- **PCR**: a TPM register holding a measurement of boot state.
- **mTLS**: TLS where both client and server present certificates.
