# Module 24: Secure Network Protocols and DNS Security

Many protocols that still run on networks were designed when everyone on the network was trusted. They send passwords and data in readable form, or they trust answers without checking who sent them. A defender's job is to find these protocols, replace them with secure versions, and watch the services attackers like to abuse, above all DNS. This module covers why legacy protocols are risky, the secure replacements, TLS and certificate hygiene, DNS attacks and DNSSEC, and DNS filtering with secure email transport. It is written for defenders who secure systems they are responsible for.

## Lesson 1: Why legacy protocols are dangerous

Alder & Finch, the accounting firm from the previous module, has just run its first inventory scan of the office network. The report lists a file server still offering Telnet, a scanner that uploads documents over FTP, an old printer that answers SNMP, and a Windows file server with SMBv1 enabled. Nothing is broken, and nobody has complained. This lesson explains why those four lines still count as findings: what these protocols do wrong, what an attacker can do with them, and how you decide what to do about each one. By the end you should be able to explain why a protocol is unsafe, and build the inventory that turns a scan into a plan.

### What a protocol is, and what old ones leave out

A **protocol** is a set of agreed rules two systems follow to talk to each other: what a request looks like, how the other side answers, and which port the conversation happens on. A **port** is a numbered doorway on a host; a service listens on one, and the pair of an address and a port tells the network which program a packet is for. You met these in the networking module.

Many protocols from the 1970s and 1980s were written for small networks where every computer belonged to a university or a company and every user was trusted. Their authors reasonably left out two things. The first is **encryption**, which scrambles the data so that only the two endpoints can read it. The second is **authentication of the server**, which lets a client check that it really reached the machine it meant to reach. Without both, the protocol carries everything as plain text and believes whoever answers.

A protocol that sends its data unencrypted is called a **cleartext protocol**. Telnet (TCP port 23), which gives a remote command line, sends every keystroke as it is typed, including the username and password. FTP (TCP 21) sends the same login in readable form and then the files. HTTP (TCP 80) sends web pages and form fields, POP3 (110) and IMAP (143) send mail and mailbox passwords, and SNMP versions 1 and 2c (UDP 161) protect a device with a single shared word, the community string, also sent in the clear.

### What an attacker does with cleartext

Picture the scanner at Alder & Finch uploading a client's tax return over FTP. The packets travel from the scanner to the file server through switches, and possibly across a Wi-Fi access point. Anyone who can capture packets at any of those points reads the FTP username, the password and the document, with no cracking needed. Capturing traffic to read it is **network sniffing**, and MITRE ATT&CK, the public catalogue of attacker techniques, lists it as T1040. The attacker does not have to be a stranger at the door. It might be malware on one office laptop, or a guest who plugged into a spare wall socket.

The second missing feature causes a different attack. If the client cannot verify the server, an attacker who can place themselves in the path can answer in its place. This is an **adversary-in-the-middle** attack (T1557): the attacker sits between the two parties, passes traffic along so that nothing looks wrong, and reads or changes it on the way. On a cleartext protocol the attacker needs no stolen key and no clever mathematics.

A few legacy protocols are risky for other reasons. **SMBv1** is the oldest version of the Windows file-sharing protocol. It has had serious remote-code-execution flaws, and the worldwide WannaCry ransomware outbreak in 2017 spread through one of them. Microsoft no longer installs SMBv1 by default in Windows 11 or in Windows Server 2019 and later, but older systems may still have it, and some old devices demand it. **LLMNR** and **NBT-NS** are fallback ways for Windows computers to find a name when DNS fails: they simply shout the question to the local network. Any machine can answer, so an attacker on the network answers "that is me" and receives the credential hash the victim sends to prove who it is.

### Why the old protocols stay

If these are so bad, why are they still running? Usually for one of three reasons. A device is old: printers, scanners, cameras and industrial equipment last for fifteen years and may only speak the old protocols. An application depends on a protocol and nobody dares touch it. Or it has simply always worked, and nobody owns the question. None of these makes the risk go away. They explain why the answer is a plan rather than a switch: upgrade the device, **isolate** it in a separate network zone where only the one machine that needs it can reach it, or add a **compensating control**, a different safeguard that reduces the risk when the ideal fix is not possible.

One more trap deserves mention. Teams often assume that an internal network is safe, so internal cleartext is acceptable. But the attacker you plan for is the one who has already got a foothold on one internal machine through phishing or a stolen password. From there, internal cleartext is the easiest thing to read. Traffic inside the office deserves protection for the same reason as traffic across the internet.

### Building the inventory

You cannot replace what you do not know is running, so the first step is an **inventory**: a list of every cleartext service, with where it runs, who uses it and why. Start with the hosts you administer and ask each one what it is listening on. Then confirm from the network side with an authorised scan, because the scan finds the devices you forgot. Record each finding with the host, the protocol, the owner, the data that crosses it (a printer status page and a tax return are not the same risk) and the plan: replace, isolate, or accept with a written reason and a review date. The inventory is the document the rest of this module turns into action.

### In practice

On a Linux server you own, list what is listening and filter for the cleartext ports. `ss` shows sockets; `-t` and `-u` select TCP and UDP, `-l` listening only, `-p` the owning process, `-n` numbers instead of names:

```bash
sudo ss -tulpn | grep -E ':(21|23|80|110|143|161)\b'
```

If a line appears, the last column names the program, which tells you which package or service to deal with. With written authorisation, scan your own address range to find what the hosts do not tell you. This example uses a documentation address range, which you would replace with your own:

```bash
nmap -Pn -sT -p 21,23,80,110,143 192.0.2.0/24
```

`-Pn` skips the "is the host up" check, `-sT` makes ordinary full connections, and `-p` lists the ports. A port reported `open` means a service answered. On a Windows server, ask whether SMBv1 is still enabled:

```powershell
Get-SmbServerConfiguration | Select-Object EnableSMB1Protocol, EnableSMB2Protocol
```

`EnableSMB1Protocol : True` is a finding to schedule for removal. Before disabling it, check which clients and devices actually use it, so you do not discover them through an outage.

### Common mistakes

- Assuming an internal network is safe, so internal traffic can stay in cleartext. Attackers who gain a foothold read internal traffic too.
- Disabling a protocol without checking what depends on it, then reverting the change after an outage and never trying again.
- Treating a legacy device as untouchable. If it cannot be upgraded, isolate it and restrict who can reach it.
- Scanning networks you do not own or have no permission to test.

### Key ideas

- Cleartext protocols (Telnet, FTP, HTTP, POP3, IMAP, SNMP v1 and v2c) let anyone on the path read credentials and data.
- Missing server authentication allows adversary-in-the-middle attacks.
- SMBv1, LLMNR and NBT-NS are risky for their own reasons and should be removed or disabled.
- Legacy protocols survive because of old devices, old applications and habit, and they need a plan: replace, isolate or compensate.
- Start with an inventory of what runs, who owns it and what crosses it.

### Key terms

- **Cleartext protocol**: a protocol that sends data without encryption.
- **Network sniffing**: capturing traffic to read it.
- **Adversary-in-the-middle**: an attacker positioned between two parties who reads or changes their traffic.
- **SMBv1**: the oldest version of the Windows file-sharing protocol; retire it.
- **Compensating control**: a safeguard used when the ideal fix is not possible.

## Lesson 2: Replacing Telnet, FTP and HTTP with SSH, SFTP and HTTPS

Alder & Finch's web team lead, Tomas Novak, has been given the scan results and a change ticket: replace each cleartext service with a secure equivalent. Each cleartext protocol has a replacement that does the same job with encryption and server authentication, but the replacements are not drop-in. They have different ports, different ways to log in, and settings that decide whether they are actually safe. This lesson walks through each replacement and the settings that matter, so you can plan the change and avoid locking yourself out.

### SSH replaces Telnet

**SSH** (Secure Shell, TCP port 22) gives the same remote command line as Telnet, inside an encrypted connection. When a client connects, the server presents its **host key**, a public key that identifies that server. The client checks it against a list of keys it has seen before, which on Linux and macOS is the file `~/.ssh/known_hosts`. On first contact the client has nothing to compare against, so it shows a fingerprint, a short hash of the key, and asks you to accept it. This is the moment to be careful: if you accept a fingerprint without checking, an attacker in the middle could be the one presenting it. Compare it with the fingerprint shown on the server itself, obtained through a separate channel. Later, if the stored key and the presented one differ, the client prints a loud warning. It can mean the server was rebuilt, and it can mean someone is in the middle. Find out which before connecting.

After the server is authenticated, the user must prove who they are. Passwords work, but they can be guessed, and an SSH server on the internet is guessed at constantly. A better method is a **key pair**: two linked keys, a private key that stays on the user's computer and a public key placed on the server. The server challenges the client to prove it holds the private key, and the secret itself never crosses the network. There is no password to guess, and a passphrase on the private key protects it if the laptop is stolen.

### SFTP and FTPS replace FTP

FTP has two problems beyond cleartext: it uses one connection for commands and separate connections for data, which makes firewalls awkward. There are two secure replacements, and they are different protocols. **SFTP** is file transfer carried over an SSH connection, so it uses TCP 22 and the same keys and settings as SSH. **FTPS** is the original FTP design wrapped in TLS, which you will meet in the next lesson, and it still needs a control port and data ports. Despite the similar names, SFTP is not "FTP with a lock". Choose SFTP for new work, because one port and one set of keys is simpler to secure and to firewall; keep FTPS for partners and devices that can only speak it. The older `scp` command copies files over SSH as well, and in current OpenSSH versions it uses the SFTP protocol underneath.

### HTTPS replaces HTTP

**HTTPS** is HTTP carried inside a TLS connection on TCP 443. The browser checks the server's certificate before sending anything, then encrypts the whole conversation, including the cookie that keeps the user signed in. Turning it on is not enough on its own, because a user can still type `http://` or follow an old link. Two settings close that gap. The first is a redirect on port 80 that sends every request to the HTTPS address. The second is the **HSTS** header, short for HTTP Strict Transport Security: a response header (`Strict-Transport-Security`) that tells the browser to use only HTTPS for this site for a stated time, so it does not send an unprotected request again while that time lasts. Browsers honour the header only when it arrives over HTTPS. Start with a short `max-age` while you test, because a long one commits every visitor to HTTPS even if you break your certificate.

### Mail and SNMP

Mail clients have secure versions of their old protocols. **IMAPS** (TCP 993) and **POP3S** (995) use TLS from the first byte, which is called implicit TLS. Alternatively IMAP and POP3 can start in cleartext and upgrade with a command called STARTTLS. Sending mail from a client to the organisation's server, called submission, uses TCP 587 with STARTTLS, or TCP 465 with implicit TLS. Whichever you choose, configure the client to require encryption, not to try it. **SNMPv3** replaces versions 1 and 2c with real authentication and optional encryption instead of a shared community string; configure it with a user and the "authPriv" level, which authenticates and encrypts.

### Hardening SSH once it is on

Replacing Telnet with SSH helps only if SSH itself is set up well. The settings that matter are in the server's configuration file, `/etc/ssh/sshd_config`. `PermitRootLogin no` stops anyone logging in directly as the all-powerful root account, so attackers must find a named user first. `PasswordAuthentication no` turns off password login. Also set `KbdInteractiveAuthentication no`, because that separate method defaults to yes and, where the server uses PAM (the Linux login framework), it usually serves the same role as a password prompt. With both off, only keys work, which defeats password guessing. `AllowUsers` lists the accounts that may log in at all. Keep the software patched, remove a person's public key from `authorized_keys` the day they leave, and never leave Telnet running alongside the new service, because an attacker will use the weaker door.

### In practice

Create a modern key pair on your computer and install the public half on a server you manage. `ed25519` is a current, compact key type; `-C` adds a label:

```bash
ssh-keygen -t ed25519 -C "helen@example.com"
ssh-copy-id helen@server.example.com
```

Check key login works from a second terminal before you change anything else. Then set the server options and test the file before applying it:

```bash
# /etc/ssh/sshd_config
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
AllowUsers helen
```

```bash
sudo sshd -t && sudo systemctl reload ssh
```

`sshd -t` only checks syntax, and the `&&` means the reload happens only if the check passed. On some distributions the service is called `sshd`. Keep your current session open and open a new one to test before you log out, so a mistake does not lock you out. To compare a host key against what the client shows, print its fingerprint on the server:

```bash
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

Finally, check a web server you own: the first command should show a redirect to HTTPS, and the second should show the HSTS header.

```bash
curl -sI http://www.example.com | head -n 5
curl -sI https://www.example.com | grep -i strict-transport-security
```

### Common mistakes

- Turning on SSH but leaving Telnet running as well.
- Accepting a changed SSH host key warning without checking. It can mean the server was rebuilt, or that someone is in the middle.
- Disabling password login before confirming key login works, and locking everyone out.
- Using HTTPS on the login page only. Every page that carries a session cookie should be HTTPS.
- Confusing SFTP and FTPS when writing firewall rules: SFTP needs one port, FTPS needs control and data ports.

### Key ideas

- SSH replaces Telnet, SFTP replaces FTP, HTTPS replaces HTTP, SNMPv3 replaces SNMP v1 and v2c, and mail uses TLS-protected ports.
- SFTP (over SSH) and FTPS (FTP over TLS) are different protocols.
- The first SSH connection must have its host key fingerprint verified through a separate channel.
- Key-based login, no direct root login and an allow-list of users make SSH hard to attack.
- HTTPS needs a redirect from port 80 and the HSTS header to be reliable.

### Key terms

- **SSH**: an encrypted protocol for remote shells and file transfer.
- **SFTP**: file transfer over SSH.
- **FTPS**: FTP protected by TLS.
- **HSTS**: a header telling browsers to use HTTPS only for a site.
- **Host key**: the key that identifies an SSH server to clients.

## Lesson 3: TLS versions, ciphers and certificate hygiene

Tomas has moved the firm's intranet to HTTPS, and the padlock appears in the browser. Then the scan returns a new finding: the server still accepts TLS 1.0, and its certificate expires in nine days. A padlock means that some encryption is in use, not that the encryption is good. **Transport Layer Security (TLS)** protects most traffic on the internet, and it works only when its versions, algorithms and certificates are managed. This lesson explains what TLS actually does during a connection, which settings decide how strong it is, and what certificate hygiene means as day-to-day work.

### What TLS provides and how a connection starts

TLS gives three things. **Confidentiality** means that eavesdroppers see only scrambled data. **Integrity** means that any change to the data in transit is detected. **Server authentication** means that the client knows it reached the real server. The third is what stops an adversary-in-the-middle, and it depends on certificates.

A connection begins with a **handshake**. The client opens by saying which TLS versions and which **cipher suites** it supports. A cipher suite is a named bundle of the algorithms to be used: how the two sides agree on a secret key, how the server proves its identity, and how the data is encrypted and protected from tampering. The server picks a version and a suite from the client's list, then sends its **certificate**. Both sides combine their contributions to create fresh secret keys, and from then on the data is encrypted with them. The strength of the whole connection is therefore decided by the versions and suites the server is willing to choose. If it is willing to choose a weak one, an attacker who can interfere with the handshake may push both sides into using it. That is why you remove weak options instead of just adding strong ones.

### Versions to allow and versions to remove

**TLS 1.3** (RFC 8446) is the current version and **TLS 1.2** is still widely needed. Allow both. SSL 2.0, SSL 3.0, TLS 1.0 and TLS 1.1 are deprecated; RFC 8996 formally retired TLS 1.0 and 1.1 because of weaknesses that cannot be patched away. Disabling them is a standard hardening step. Before you do it, find out who still connects with them, using the server logs or a monitoring period, because an old device or an old Java application may fail. Then plan an upgrade for that client, as lesson 1 described, instead of leaving the whole service weak for one machine.

TLS 1.3 also removed the choices that caused trouble. It offers only a short list of strong suites, so enabling it removes whole categories of mistakes. With TLS 1.2 the responsibility is yours: prefer suites that use ECDHE for the key exchange and an authenticated-encryption mode, AES-GCM or ChaCha20-Poly1305, and remove RC4, 3DES, export-grade and NULL suites (NULL means no encryption at all). Use the Mozilla server-side TLS guidance as a maintained list of acceptable settings, so you do not have to keep your own.

### Forward secrecy

ECDHE matters because of **forward secrecy**. In an ECDHE exchange, each connection uses a temporary key pair that is thrown away afterwards. Suppose an attacker records a month of encrypted traffic and, a year later, steals the server's private key. Without forward secrecy the key may unlock the whole recording. With it, the old sessions' keys no longer exist anywhere, so the recording stays unreadable. TLS 1.3 removed the static RSA and Diffie-Hellman key exchanges, so every certificate-based handshake has forward secrecy. With TLS 1.2 it depends on the suite you allow, which is why the suite list matters: a suite that uses a fixed key exchange gives up this protection, and you cannot see the difference from the padlock.

### Certificates and trust

A **certificate** is a signed statement that binds a public key to a name, such as `intranet.alderfinch.example`. The signer is a **certificate authority (CA)**, an organisation that browsers and operating systems already trust. When a client receives the certificate it checks four things: the signature chains up to a trusted root CA, the name matches the address the user asked for, today's date is inside the validity period, and the certificate has not been revoked. If any check fails, the browser shows a warning, and that warning is the main signal that something may be wrong, including an adversary-in-the-middle. Never teach users to click through it. For the same reason, never disable verification in code or scripts, for example by using `curl -k`, to "make it work": that removes the one protection TLS exists to give.

Use the right CA for the job. A public CA suits public sites. For internal services, run an internal CA and distribute its root certificate to your managed devices, so staff see no warnings. Self-signed certificates are fine in a lab, but in production they teach people to accept warnings.

### Certificate hygiene is operational work

Most certificate incidents are not attacks. A certificate expires on a Saturday because nobody owned the renewal, and a service is down. Hygiene means keeping an inventory of every certificate with its owner and expiry date, renewing in good time, and automating where possible. Public certificate lifetimes keep getting shorter (the CA/Browser Forum Baseline Requirements cap them at 200 days from March 2026, falling to 100 days in 2027 and 47 days in 2029), which makes automation essential, and the ACME protocol, used by Let's Encrypt and others, lets a server renew by itself. Protect private keys: give each system its own, keep it out of shared folders and tickets, and if one may have leaked, replace the certificate and have the old one revoked.

You can also watch from the outside. **Certificate Transparency** is a set of public logs in which CAs record every certificate they issue. Monitoring these logs for your domain names tells you if someone obtains a certificate for your name that you did not request.

### In practice

Check what certificate a server presents. `-servername` sends the site name, which many servers need to choose the right certificate; the second command reads out the name, issuer and dates (use servers you own):

```bash
openssl s_client -connect www.example.com:443 -servername www.example.com </dev/null 2>/dev/null \
  | openssl x509 -noout -subject -issuer -dates
```

Test that an old version is refused. This should fail on a correctly configured server. Be aware that a modern local OpenSSL may not offer TLS 1.1 at all, in which case a failure proves nothing about the server, and you should use the scanner below:

```bash
openssl s_client -connect www.example.com:443 -tls1_1 </dev/null
```

An Nmap script lists every version and suite a server accepts and grades them (own systems only):

```bash
nmap -Pn --script ssl-enum-ciphers -p 443 192.0.2.10
```

On a Windows server, find certificates that expire within 30 days:

```powershell
Get-ChildItem Cert:\LocalMachine\My |
  Where-Object NotAfter -lt (Get-Date).AddDays(30) |
  Select-Object Subject, NotAfter, Thumbprint
```

### Common mistakes

- Letting a certificate expire on a production service because no one owned renewal.
- Leaving old protocol versions on "for compatibility" without checking who still needs them.
- Reusing one private key across many servers or keeping it in a shared folder.
- Using `-k` or turning off verification in an application and forgetting to turn it back on.
- Trusting any certificate for an internal name because "it is only internal".

### Key ideas

- TLS gives confidentiality, integrity and server authentication; a padlock does not say how strong it is.
- Allow TLS 1.3 and TLS 1.2; disable SSL and TLS 1.0 and 1.1 after checking who still uses them.
- Prefer ECDHE with AES-GCM or ChaCha20-Poly1305; forward secrecy protects recorded traffic if a key is stolen later.
- A client trusts a certificate only if the signature chains to a trusted root, the name matches, the dates are valid and it is not revoked.
- Certificate hygiene means an inventory, automated renewal, protected private keys and monitoring Certificate Transparency.

### Key terms

- **TLS**: the protocol that encrypts and authenticates most internet traffic.
- **Cipher suite**: the set of algorithms a TLS connection uses.
- **Forward secrecy**: protection of past sessions if a long-term key is stolen later.
- **Certificate authority (CA)**: an organisation that signs certificates.
- **Certificate Transparency**: public logs of issued certificates.

## Lesson 4: DNS attacks and DNSSEC

When Helen types the address of the firm's client portal, her laptop does not know where that is. It first asks the **Domain Name System (DNS)**, the internet's directory that turns names such as `portal.alderfinch.example` into the numeric addresses computers use. Almost every connection begins with a DNS lookup, which makes DNS both essential and a rewarding target. If an attacker controls the answer, the attacker controls where the user goes, and TLS warnings are then the only thing left to stop them. This lesson explains how DNS answers are found, how they are attacked, what DNSSEC adds, and what a defender should watch.

### How a DNS answer is found

Helen's laptop sends its question to a **recursive resolver**, usually run by the office or the internet provider. The resolver does the work of finding the answer. It asks a **root server** which servers handle `.example`, asks those which servers handle `alderfinch.example`, and finally asks that domain's **authoritative server**, the one that holds the real records, for the address. The resolver gives the answer to the laptop and also keeps it, a **cache**, for the number of seconds the record's TTL (time to live) allows, so the next person's question is answered at once.

The original design has no way to prove an answer is genuine. The resolver sends a question in a UDP packet and accepts a reply that looks like it came from the right place and carries the matching 16-bit query ID. If the resolver is fooled into accepting a forged reply, that falsehood goes into the cache, and every user of the resolver is sent there until the record expires.

### Attacks on DNS

**DNS cache poisoning**, or DNS spoofing, is that attack. The attacker races the real server with forged replies, trying to guess the query ID and source port. The defences are randomising the query ID and the source port so that guessing becomes impractical, keeping resolver software patched, and using DNSSEC.

**DNS hijacking** is simpler and more common: the attacker changes where a domain points by taking over the account that controls it. That may be the account at the registrar where the domain is registered, at the DNS hosting provider, or the authoritative server itself. The defences are strong, unique passwords and multi-factor authentication on those accounts, a **registry lock** (a registrar service that blocks changes unless confirmed by extra steps) for important domains, and monitoring that alerts you when records change.

**Dangling DNS records** lead to subdomain takeover. Suppose `files.alderfinch.example` is a CNAME, an alias record, pointing to a name at a cloud provider. The team deletes the cloud service but forgets the DNS record. An attacker registers the same name at the provider and now serves content under the firm's own subdomain, which visitors trust. Audit your DNS records whenever you retire a service.

**DNS tunnelling** abuses DNS to move data. Malware encodes stolen data into the names it asks about, such as `a9f3k2x....evil.example`, and the attacker's authoritative server for that domain reads them; answers carry commands back. It works because DNS is rarely blocked. MITRE ATT&CK catalogues it under Application Layer Protocol: DNS (T1071.004). You spot it in the logs: very long or random-looking names, many unique subdomains of a single domain from one client, and unusually large TXT responses. Finally, an **open resolver**, one that answers anyone on the internet, can be used in amplification attacks, where a small spoofed query produces a large reply aimed at a victim. Limit recursion to your own clients.

### What DNSSEC adds

**DNSSEC** (DNS Security Extensions) adds **digital signatures** to DNS data. The owner of a zone, the collection of records for a domain, signs its records with a private key and publishes the matching public key. A validating resolver checks each answer's signature. Four record types matter: **DNSKEY** holds the zone's public key, **RRSIG** is the signature over a set of records, and **DS** (Delegation Signer) is a hash of the child zone's key, stored in the parent zone. The DS record builds a chain: the root zone vouches for `.example`, `.example` vouches for `alderfinch.example` through its DS record, and the zone vouches for its own records. If a forged answer lacks a valid signature in that chain, a validating resolver refuses it.

It is just as important to say what DNSSEC does not do. It proves that an answer is **authentic and unaltered**. It does not encrypt anything and does not hide which names a user looks up. Protecting the path between a client and its resolver is the job of **DNS over TLS (DoT)**, on TCP 853, and **DNS over HTTPS (DoH)**, on 443. These complement DNSSEC and do not replace it. DNSSEC has operating costs too: keys must be managed and rolled over carefully, and a mistake, such as an expired signature or a DS record at the registrar that no longer matches the key, makes the whole domain fail for validating clients. Many organisations sign their public zones and always enable validation on their own resolvers.

### In practice

Ask a validating resolver for a signed answer. The `ad` flag in the reply means "authenticated data": the resolver verified the signatures. `+dnssec` also shows the RRSIG records:

```bash
dig +dnssec www.example.com A
```

Compare a zone's published key with the DS record in its parent; if the DS exists but does not match, validating clients will fail:

```bash
dig example.com DNSKEY +short
dig example.com DS +short
```

On a name server you manage, test whether zone transfers are limited. AXFR asks a server to hand over a whole zone, which is meant only for your secondary servers:

```bash
dig example.com AXFR @ns1.example.com
```

If this works from a machine that is not a secondary, fix the transfer settings. In the resolver logs, look for one client making thousands of queries for different long subdomains of the same domain. To check you do not run an open resolver, query it from outside your network for a name it has no reason to answer, and expect a refusal.

### Common mistakes

- Assuming DNSSEC encrypts DNS. It signs; it does not hide.
- Signing a zone and then forgetting the DS record at the registrar, or letting keys expire.
- Leaving old CNAME records after deleting a cloud service.
- Allowing zone transfers to any host.
- Protecting the web servers well but using a weak password on the registrar account.

### Key ideas

- A recursive resolver finds and caches answers; an authoritative server holds the real records.
- Cache poisoning, hijacking, dangling records, tunnelling and open resolvers are the main DNS attacks, each with its own defence.
- DNSSEC signs records so a validating resolver can detect forged ones, through the DNSKEY, RRSIG and DS chain from the root.
- DNSSEC gives authenticity, not privacy; DoT and DoH protect the path to the resolver.
- Account security at the registrar and DNS host matters as much as server security.

### Key terms

- **Recursive resolver**: a server that finds answers for clients and caches them.
- **Cache poisoning**: inserting a forged answer into a resolver's cache.
- **DNS tunnelling**: hiding data inside DNS traffic.
- **DNSSEC**: signatures that let resolvers verify DNS answers.
- **DS record**: a hash of a child zone's key stored in the parent zone.
- **DoT / DoH**: DNS carried inside TLS or HTTPS.

## Lesson 5: DNS filtering and secure email transport

Two last problems remain at Alder & Finch. A bookkeeper clicked a link in a phishing email, and the office needs to stop other staff reaching the same fake page. Separately, the firm has had clients receive invoices that were forged to look like they came from it. The first is a job for the DNS resolver, which sees nearly every connection before it starts. The second is a job for the email system. This lesson covers both: how to block malicious names at the resolver, and how to protect mail in transit and prove who sent it.

### DNS filtering

**DNS filtering** makes the resolver refuse to answer, or answer with a different address, for names known to be harmful: phishing sites, malware download servers and the domains malware uses to take instructions, called command-and-control domains. It protects every device that uses the resolver, including printers and cameras that cannot run security software, and it is quick to deploy. The block list comes from threat intelligence feeds, categories (many organisations block domains registered in the last few days, since attackers use throwaway domains) and your own entries.

When a query is blocked, the resolver either returns an error or sends the user to a warning page. A **sinkhole** is the variation where the bad name is answered with a safe address you control. Any device that then connects to your sinkhole is a lead: it tried to reach a bad domain, and may be infected. For this reason, log every blocked query with the client that made it, and read the logs. A list of blocked names without a person looking at it protects, but it does not tell you which laptop to examine.

### Keeping the filter from being bypassed

Filtering has limits you must plan for. Malware can connect to an IP address directly and never ask DNS. It can use a domain that is not on any list yet. And a browser or an application can send its questions with DoH to a public resolver, straight past your filter, because to the network that traffic looks like ordinary HTTPS. To close those gaps, make your resolver the only one clients may use. Block outbound DNS (UDP and TCP 53) and DoT (TCP 853) from client networks to anything except your resolvers. Because DoH shares port 443 with everything else, manage it where it lives: set the browsers' DoH policy centrally, and where you can, block known public DoH servers. No single control is complete; the filter is one layer among several.

### Why email needs its own protection

Email travels between servers using **SMTP**, which like other old protocols was designed without encryption or sender checks. Two separate questions follow, and the controls answer them separately. First: is the connection between mail servers protected from eavesdropping? Second: is the sender who they say they are?

For the first, mail servers use **STARTTLS**, a command that upgrades an open connection to TLS. It is **opportunistic**: if both sides support it, they use it, and if not, mail goes in cleartext. An attacker in the path can strip the upgrade offer from the conversation, and the servers quietly carry on unencrypted, so STARTTLS alone does not guarantee protection. Two standards let a domain demand more. **MTA-STS** (RFC 8461) lets a domain publish a policy, fetched over HTTPS, telling sending servers to deliver mail only over TLS with a valid certificate for the right name. It has a `testing` mode for trial runs and an `enforce` mode for real use. **DANE** for SMTP (RFC 7672) publishes the expected certificate details in DNS records protected by DNSSEC, which is why the previous lesson matters here. **TLS-RPT** (RFC 8460) has sending servers report failures to you, so you notice when TLS delivery to your domain breaks.

### Proving who sent the mail

Forged invoices are a sender problem. Three DNS-based checks work together. **SPF** is a DNS record listing the servers allowed to send mail for the domain; a receiver compares the connecting server with the list. **DKIM** has the sending server sign each message with a private key, and the receiver verifies the signature with a public key published in DNS. **DMARC** ties them together: it requires that the domain in the visible From address matches the domain that passed SPF or DKIM, and tells receivers what to do when the check fails, that is, when neither SPF nor DKIM passes with a matching domain: `none` (just report), `quarantine` (treat as suspicious, usually the spam folder) or `reject` (refuse). It also asks receivers to send you reports. Roll DMARC out in stages. Start with `p=none` and read the reports to find every legitimate system that sends as your domain, such as the invoicing tool and the newsletter service. Fix those, then move to `quarantine`, then `reject`. Jumping straight to `reject` blocks your own real mail.

### In practice

Look at what a domain publishes for mail and policies (your own domain here is a placeholder):

```bash
dig example.com TXT +short
dig _dmarc.example.com TXT +short
dig _mta-sts.example.com TXT +short
```

The first shows the SPF record, among others; the second and third show the DMARC and MTA-STS records. A DMARC record in observation mode looks like this, using the reserved example domain:

```text
_dmarc.example.com.  TXT  "v=DMARC1; p=none; rua=mailto:dmarc-reports@example.com"
```

`p=none` means report only, and `rua` is where aggregate reports are sent. To test that your mail server offers TLS, make a STARTTLS connection and read the certificate details in the output (a server you own):

```bash
openssl s_client -starttls smtp -connect mail.example.com:25 -servername mail.example.com </dev/null
```

To force clients to use only your resolver at 192.0.2.53 (a documentation address) on a Linux router, first accept the resolver's own outbound queries, then drop other DNS traffic. This assumes a table named `filter` with a `forward` chain already exists. Rule order matters, since the first match wins:

```bash
sudo nft add rule inet filter forward ip saddr 192.0.2.53 accept
sudo nft add rule inet filter forward ip daddr != 192.0.2.53 udp dport 53 drop
sudo nft add rule inet filter forward ip daddr != 192.0.2.53 tcp dport { 53, 853 } drop
```

Test from a client before relying on it. Then review resolver logs weekly: the most blocked domains, the devices with the most blocks and first-time lookups of newly registered domains.

### Common mistakes

- Believing STARTTLS guarantees encrypted mail. Without MTA-STS or DANE it can be downgraded.
- Jumping straight to DMARC `p=reject` before checking that all legitimate senders pass, which blocks real mail.
- Filtering DNS but letting devices use any resolver, or DoH, so the filter is bypassed.
- Collecting blocked-query logs and never looking at them.
- Forgetting that public DNS records are visible to everyone, including attackers.

### Key ideas

- DNS filtering blocks harmful names at the resolver for every device, and its logs point to infected machines.
- The filter works only if clients are forced to use your resolver and DoH is managed.
- SMTP between servers is cleartext unless TLS is used; STARTTLS is opportunistic and can be downgraded.
- MTA-STS and DANE require TLS for delivery, and TLS-RPT reports failures.
- SPF, DKIM and DMARC authenticate the sender; roll out DMARC from `none` to `quarantine` to `reject`.

### Key terms

- **DNS filtering**: blocking malicious domains at the resolver.
- **Sinkhole**: a safe address that bad names are redirected to.
- **STARTTLS**: a command that upgrades a connection to TLS.
- **MTA-STS**: a policy requiring TLS for mail delivery to a domain.
- **DANE**: publishing TLS certificate information in DNSSEC-signed DNS records.
- **SPF, DKIM, DMARC**: the three DNS-based checks that authenticate email senders.
