# Module 24: Secure Network Protocols and DNS Security

Many protocols that still run on networks were designed when everyone on the network was trusted. They send passwords and data in readable form, or they trust answers without checking who sent them. A defender's job is to find these protocols, replace them with secure versions, and watch the services attackers like to abuse, above all DNS. This module covers why legacy protocols are risky, the secure replacements, TLS and certificate hygiene, DNS attacks and DNSSEC, and DNS filtering with secure email transport. It is written for defenders who secure systems they are responsible for.

## Lesson 1: Why legacy protocols are dangerous

A protocol is a set of rules two systems follow to talk. Older protocols often skip encryption and authentication, so anyone who can see the traffic can read it, and anyone who can inject traffic can pretend to be a server.

### Key ideas
- **Cleartext protocols** send data unencrypted. Telnet (TCP 23), FTP (TCP 21), HTTP (TCP 80), POP3 (TCP 110), IMAP (TCP 143), SMTP without encryption (TCP 25) and SNMP versions 1 and 2c (UDP 161) all expose credentials or data to anyone on the path.
- An attacker who captures traffic on a shared network, a compromised switch or a rogue Wi-Fi access point can read cleartext passwords directly. MITRE ATT&CK lists this as Network Sniffing (T1040).
- Without authentication of the server, a client cannot tell the real server from an impostor. This allows adversary-in-the-middle attacks (T1557), where an attacker sits between client and server and reads or changes traffic.
- Some legacy protocols are risky for other reasons. **SMBv1** has a long record of serious vulnerabilities and is disabled by default in current Windows. **LLMNR** and **NBT-NS** are name-resolution fallbacks that attackers abuse to capture credential hashes. **Telnet** and **rsh** have no encryption at all.
- The first defensive step is an **inventory**: you cannot replace what you do not know is running. Find which cleartext services exist, who uses them and why.
- Common reasons legacy protocols survive: old devices (printers, cameras, industrial equipment), old applications, and "it has always worked". These need a plan, such as an upgrade, isolation in a separate network zone, or a compensating control, not silence.

### In practice
- Look for listening cleartext services on a server you own:

```bash
sudo ss -tulpn | grep -E ':(21|23|80|110|143|161)\b'
```

- With authorisation, scan your own range for cleartext service ports to build an inventory (documentation range shown):

```bash
nmap -Pn -sT -p 21,23,80,110,143 192.0.2.0/24
```

- On a Windows server, check whether SMBv1 is still enabled and what the server offers:

```powershell
Get-SmbServerConfiguration | Select-Object EnableSMB1Protocol, EnableSMB2Protocol
```

- Record every finding with: the host, the protocol, the owner, what data crosses it, and the plan to replace or isolate it.

### Common mistakes
- Assuming an internal network is safe, so internal traffic can stay in cleartext. Attackers who gain a foothold read internal traffic too.
- Disabling a protocol without checking what depends on it, then reverting the change after an outage and never trying again.
- Treating a legacy device as untouchable. If it cannot be upgraded, isolate it and restrict who can reach it.
- Scanning networks you do not own or have no permission to test.

### Key terms
- **Cleartext protocol:** a protocol that sends data without encryption.
- **Network sniffing:** capturing traffic to read it.
- **Adversary-in-the-middle:** an attacker positioned between two parties who reads or changes their traffic.
- **SMBv1:** the oldest version of the Windows file-sharing protocol; retire it.
- **Compensating control:** a safeguard used when the ideal fix is not possible.

## Lesson 2: Replacing Telnet, FTP and HTTP with SSH, SFTP and HTTPS

Each common cleartext protocol has a secure replacement that does the same job with encryption and server authentication.

### Key ideas
- **SSH** (TCP 22) replaces Telnet and rsh. It encrypts the session and authenticates the server with a host key. Users authenticate with a password or, better, a **public key**.
- **SFTP** (file transfer over SSH, TCP 22) and **SCP** replace FTP. **FTPS** (FTP over TLS) is a separate option that keeps the FTP design. SFTP and FTPS are different protocols, and SFTP is not "FTP with a lock".
- **HTTPS** (TCP 443) is HTTP inside a TLS connection. It replaces HTTP. Redirect port 80 to 443 and send the **HSTS** header (`Strict-Transport-Security`) so browsers refuse to use HTTP for your site again.
- Mail clients should use **IMAPS** (TCP 993) and **POP3S** (TCP 995), or IMAP and POP3 with STARTTLS, and **submission** on TCP 587 with STARTTLS or TCP 465 with implicit TLS.
- **SNMPv3** adds authentication and encryption to SNMP; use it in place of v1 and v2c, which send a community string in cleartext.
- **SSH host keys** let the client check it is talking to the right server. The first time you connect, you are shown a fingerprint. Verify it out of band; do not just accept it.
- Harden SSH: disable password login where you can, disable direct root login, allow only named users or groups, and keep the software patched. Public key authentication removes the password that attackers try to guess.
- Protect private keys with a passphrase and file permissions, and remove public keys from `authorized_keys` when a person leaves.

### In practice
- Create a modern key pair and install the public key on a server you manage:

```bash
ssh-keygen -t ed25519 -C "helen@example.com"
ssh-copy-id helen@server.example.com
```

- Set the key lines in the SSH server configuration, then test the file before reloading it:

```bash
# /etc/ssh/sshd_config
PermitRootLogin no
PasswordAuthentication no
AllowUsers helen
```

```bash
sudo sshd -t && sudo systemctl reload ssh
```

  The service is named `sshd` on some distributions. Keep your current session open and test a second login before you log out, so a mistake does not lock you out.
- Show the fingerprint of a host key so you can compare it to what the client displays:

```bash
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

- Check what a web server returns on port 80 and whether HSTS is set (use a server you own):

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

### Key terms
- **SSH:** an encrypted protocol for remote shells and file transfer.
- **SFTP:** file transfer over SSH.
- **FTPS:** FTP protected by TLS.
- **HSTS:** a header telling browsers to use HTTPS only for a site.
- **Host key:** the key that identifies an SSH server to clients.

## Lesson 3: TLS versions, ciphers and certificate hygiene

Transport Layer Security (TLS) protects most of the internet's traffic. It gives confidentiality, integrity and server authentication, but only when versions, ciphers and certificates are managed.

### Key ideas
- **TLS 1.3** (RFC 8446) and **TLS 1.2** are the versions to allow. SSL 2.0, SSL 3.0, TLS 1.0 and TLS 1.1 are deprecated and should be disabled. TLS 1.0 and 1.1 were formally deprecated by RFC 8996.
- A **cipher suite** names the algorithms used. Prefer suites with forward secrecy (ECDHE key exchange) and authenticated encryption (AES-GCM or ChaCha20-Poly1305). Remove RC4, 3DES, export-grade and NULL suites. TLS 1.3 only includes strong suites, which is one reason to enable it.
- **Forward secrecy** means that stealing a server's private key later does not let an attacker decrypt traffic recorded earlier.
- A **certificate** binds a public key to a name. A **certificate authority (CA)** signs it. A client trusts the certificate when the signature chains to a trusted root, the name matches, the dates are valid and it is not revoked.
- Certificate hygiene is operational work: track every certificate and its expiry, renew before it expires (automation such as ACME, used by Let's Encrypt, helps), use sensible lifetimes, keep private keys protected and never share them across unrelated systems, and revoke and replace a certificate whose key may have leaked.
- **Self-signed certificates** are fine in a lab but train users to click through warnings. Use an internal CA for internal services and a public CA for public ones.
- Never tell users to ignore a certificate warning. A warning is the main signal that something is wrong, including an adversary-in-the-middle.
- Certificate Transparency logs publish issued certificates publicly, so you can monitor for certificates issued for your domains that you did not request.
- Do not disable certificate validation in code or scripts to "make it work" (for example, `curl -k`). That removes the protection TLS exists to give.

### In practice
- Inspect the certificate and protocol a server presents (a server you own or are authorised to test):

```bash
openssl s_client -connect www.example.com:443 -servername www.example.com </dev/null 2>/dev/null \
  | openssl x509 -noout -subject -issuer -dates
```

- Check that an old version is refused. This command should fail on a correctly configured server:

```bash
openssl s_client -connect www.example.com:443 -tls1_1 </dev/null
```

- Review a server's TLS settings with a scanner built for the job (own systems only):

```bash
nmap -Pn --script ssl-enum-ciphers -p 443 192.0.2.10
```

- Find certificates close to expiry on a Windows server:

```powershell
Get-ChildItem Cert:\LocalMachine\My |
  Where-Object NotAfter -lt (Get-Date).AddDays(30) |
  Select-Object Subject, NotAfter, Thumbprint
```

- Use the Mozilla server-side TLS configuration guidance and the CIS Benchmark for your web server as the reference for accepted settings.

### Common mistakes
- Letting a certificate expire on a production service because no one owned renewal.
- Leaving old protocol versions on "for compatibility" without checking who still needs them.
- Reusing one private key across many servers or keeping it in a shared folder.
- Using `-k` or turning off verification in an application and forgetting to turn it back on.
- Trusting any certificate for an internal name because "it is only internal".

### Key terms
- **TLS:** the protocol that encrypts and authenticates most internet traffic.
- **Cipher suite:** the set of algorithms a TLS connection uses.
- **Forward secrecy:** protection of past sessions if a long-term key is stolen later.
- **Certificate authority (CA):** an organisation that signs certificates.
- **Certificate Transparency:** public logs of issued certificates.

## Lesson 4: DNS attacks and DNSSEC

DNS turns names into addresses, and almost everything depends on it. Original DNS has no built-in way to prove an answer is genuine, so attackers abuse it, and defenders must both protect it and watch it.

### Key ideas
- A **recursive resolver** answers client questions by asking other servers and **caches** the results. An **authoritative server** holds the real records for a domain.
- **DNS cache poisoning** (also called DNS spoofing) is an attack in which a resolver is tricked into storing a forged answer, so users who ask for a real name are sent to an attacker's address. Defences include randomised source ports and query IDs, patched resolvers, and DNSSEC.
- **DNS hijacking** changes where a domain points by compromising the registrar account, the DNS provider account or the authoritative server. Defences are strong MFA on registrar and DNS accounts, registry lock for important domains, and monitoring for unexpected changes.
- **Dangling DNS records** (subdomain takeover) happen when a record still points at a cloud resource that has been deleted. An attacker claims the resource and receives your subdomain's traffic. Audit DNS records when you remove services.
- **DNS tunnelling** hides data inside DNS queries and answers to move data out or to run command and control. MITRE ATT&CK describes it under Application Layer Protocol: DNS (T1071.004). Signs include very long or random-looking names, many unique subdomains of one domain, and unusually large TXT responses.
- **Amplification:** open recursive resolvers can be used in denial-of-service attacks. Do not run open resolvers; limit recursion to your own clients.
- **DNSSEC** adds **digital signatures** to DNS records. A validating resolver checks that a record is signed by the zone's key and that the key chains up to the root. Key record types are **RRSIG** (the signature), **DNSKEY** (the public key) and **DS** (a hash of the child's key stored in the parent zone).
- DNSSEC proves that an answer is **authentic and unaltered**. It does not encrypt DNS and does not hide which names a user looks up. Encrypted transports such as DNS over TLS (DoT, TCP 853) and DNS over HTTPS (DoH) protect the path between client and resolver; they do not replace DNSSEC.
- DNSSEC has costs: it needs key management and careful rollover, and a mistake can make a whole domain fail to resolve for validating clients. Many organisations sign their public zones and enable validation on their resolvers.

### In practice
- Ask for a signed answer and look for the `ad` (authenticated data) flag from a validating resolver:

```bash
dig +dnssec www.example.com A
```

- Check a zone's keys and the DS record in its parent:

```bash
dig example.com DNSKEY +short
dig example.com DS +short
```

- Look at your resolver's logs for DNS tunnelling signs, such as one client making thousands of queries for different long subdomains of one domain.
- List a domain's records and check each target still exists and is yours (zone export from a server you manage):

```bash
dig example.com AXFR @ns1.example.com
```

  Zone transfers should be allowed only to your secondary servers. If this command works from an unauthorised machine, fix the transfer settings.
- Confirm your resolver is not an open resolver by querying it from outside your network for a name it should not answer for.

### Common mistakes
- Assuming DNSSEC encrypts DNS. It signs; it does not hide.
- Signing a zone and then forgetting the DS record at the registrar, or letting keys expire.
- Leaving old CNAME records after deleting a cloud service.
- Allowing zone transfers to any host.
- Protecting the web servers well but using a weak password on the registrar account.

### Key terms
- **Recursive resolver:** a server that finds answers for clients and caches them.
- **Cache poisoning:** inserting a forged answer into a resolver's cache.
- **DNS tunnelling:** hiding data inside DNS traffic.
- **DNSSEC:** signatures that let resolvers verify DNS answers.
- **DS record:** a hash of a child zone's key stored in the parent zone.
- **DoT / DoH:** DNS carried inside TLS or HTTPS.

## Lesson 5: DNS filtering and secure email transport

Because nearly every connection starts with a DNS lookup, the resolver is a good place to block threats. Email is another old protocol where secure transport and sender checks reduce abuse.

### Key ideas
- **DNS filtering** makes the resolver refuse or redirect names known to be malicious, such as phishing, malware delivery and command-and-control domains. It protects every device that uses the resolver, including ones that cannot run an agent, and it is cheap and quick to deploy.
- Filtering uses threat intelligence feeds, categories (for example newly registered domains) and local blocklists. Block, or send to a warning page, and **log every blocked query**: the logs show which device tried to reach a bad domain, which is an indicator of compromise.
- Filtering has limits. Malware can use an IP address directly, use DoH to a public resolver, or use a domain not yet on a list. Block outbound DNS (UDP and TCP 53) and DoT (TCP 853) from clients to anything except your resolvers, and manage browser DoH settings so devices cannot bypass the filter.
- A **sinkhole** is a resolver answer that sends a bad name to a safe address you control. Any device that connects to it is a lead for investigation.
- **SMTP** between mail servers is cleartext by default. **STARTTLS** upgrades a connection to TLS, but an attacker on the path can strip the upgrade request, so it is opportunistic and does not guarantee encryption.
- **MTA-STS** (RFC 8461) is a policy a domain publishes that tells sending servers to require valid TLS when delivering mail to it. **DANE** for SMTP (RFC 7672) does the same using DNSSEC-signed records. **TLS-RPT** (RFC 8460) sends you reports on delivery failures.
- Sender authentication reduces spoofing: **SPF** lists the servers allowed to send for a domain, **DKIM** signs messages, and **DMARC** tells receivers what to do when SPF and DKIM checks fail and sends reports. Start DMARC with `p=none` to observe, then move to `quarantine` and `reject` once legitimate mail is aligned.
- Together these controls cover two different problems: transport security (is the connection protected?) and sender authentication (is the sender real?).

### In practice
- Check what DNS, mail and policy records a domain publishes (your own domain):

```bash
dig example.com TXT +short
dig _dmarc.example.com TXT +short
dig _mta-sts.example.com TXT +short
```

- An example DMARC record in observation mode. The addresses use the reserved example domain:

```text
_dmarc.example.com.  TXT  "v=DMARC1; p=none; rua=mailto:dmarc-reports@example.com"
```

- Test that a mail server offers TLS (a server you own):

```bash
openssl s_client -starttls smtp -connect mail.example.com:25 -servername mail.example.com </dev/null
```

- Block clients from using outside resolvers on a Linux firewall, allowing only your resolver (documentation address):

```bash
sudo nft add rule inet filter forward ip daddr != 192.0.2.53 udp dport 53 drop
sudo nft add rule inet filter forward ip daddr != 192.0.2.53 tcp dport { 53, 853 } drop
```

- Review resolver logs weekly: top blocked domains, devices with the most blocks, and any first-time lookups of newly registered domains.

### Common mistakes
- Believing STARTTLS guarantees encrypted mail. Without MTA-STS or DANE it can be downgraded.
- Jumping straight to DMARC `p=reject` before checking that all legitimate senders pass, which blocks real mail.
- Filtering DNS but letting devices use any resolver, or DoH, so the filter is bypassed.
- Collecting blocked-query logs and never looking at them.
- Forgetting that public DNS records are visible to everyone, including attackers.

### Key terms
- **DNS filtering:** blocking malicious domains at the resolver.
- **Sinkhole:** a safe address that bad names are redirected to.
- **STARTTLS:** a command that upgrades a connection to TLS.
- **MTA-STS:** a policy requiring TLS for mail delivery to a domain.
- **DANE:** publishing TLS certificate information in DNSSEC-signed DNS records.
- **SPF, DKIM, DMARC:** the three DNS-based checks that authenticate email senders.
