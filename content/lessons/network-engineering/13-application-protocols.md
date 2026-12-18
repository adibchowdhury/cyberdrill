# Module 13: Application Protocols

Everything below the application layer exists to carry application data. When a user says "the website is down", the fault can sit in DNS, in routing, in the web server, or in the protocol the browser and server speak to each other. This module covers the protocols people use every day: the web, the encryption that protects it, email, file transfer and remote access. For each one you will learn the ports, how the conversation works, and how to test it from the command line.

## Lesson 1: HTTP and HTTPS

The Hypertext Transfer Protocol (HTTP) is how browsers, apps and APIs ask servers for data. It is a simple request and response protocol that runs on top of TCP (or, for HTTP/3, QUIC over UDP).

{{visual:https-tls}}

### Key ideas
- A client sends a **request**: a **method** (what to do), a **path** (which resource), headers and sometimes a body. The server sends a **response**: a **status code**, headers and usually a body.
- Common methods: `GET` reads a resource, `POST` sends data to be processed, `PUT` replaces a resource, `DELETE` removes it, `HEAD` is a `GET` that returns only headers.
- Status codes are grouped by their first digit: **1xx** informational, **2xx** success (`200 OK`), **3xx** redirect (`301`, `302`), **4xx** client error (`403 Forbidden`, `404 Not Found`), **5xx** server error (`500`, `502 Bad Gateway`, `503 Service Unavailable`).
- **HTTP** uses TCP port **80** and **HTTPS** (HTTP inside TLS) uses TCP port **443**. HTTP itself is unencrypted: anyone on the path can read or change it.
- Versions: HTTP/1.1 (RFC 9112) sends requests over a TCP connection; HTTP/2 (RFC 9113) multiplexes many requests on one connection; HTTP/3 (RFC 9114) runs over QUIC on **UDP 443**.
- Before any HTTP request, the client must resolve the name (DNS, Module 9) and open a TCP connection (Module 8). A failure at either step looks like "the site is down" even though the web server was never reached.

### In practice
- Fetch only the headers of a page and see the status code:

```bash
curl -I https://example.com
```

- Watch the whole exchange, including DNS, the connection and the TLS handshake:

```bash
curl -v https://example.com
```

- Check from Windows whether the port answers at all:

```powershell
Test-NetConnection -ComputerName example.com -Port 443
```

`TcpTestSucceeded : True` means TCP connected. It says nothing about whether the web application is healthy.

### Common mistakes
- Treating every error as "the network". A `502` or `503` means a device reached something that answered, so the network path works and the fault is in the web or application tier.
- Confusing a `404` (the server is fine, the path is wrong) with a connection failure (the server was never reached).
- Testing with a browser only. Browsers cache, follow redirects and use saved settings; `curl` shows what really happens.

### Key terms
- **HTTP**: the protocol for requesting and delivering web resources.
- **Status code**: a three-digit result in every response.
- **Method**: the action requested, such as `GET` or `POST`.
- **HTTPS**: HTTP carried inside a TLS-encrypted connection.

## Lesson 2: TLS and certificates

Transport Layer Security (TLS) is what turns HTTP into HTTPS. It gives a connection three things: **encryption** (nobody on the path can read it), **integrity** (nobody can change it unnoticed) and **authentication** (the client knows it is talking to the right server).

### Key ideas
- Current versions: **TLS 1.3** (RFC 8446) and **TLS 1.2** (RFC 5246). TLS 1.0 and 1.1 are deprecated (RFC 8996), and SSL 2.0 and 3.0 are obsolete.
- In a handshake the client and server agree on a version and cipher suite, the server proves its identity with a **certificate**, and both sides derive shared session keys. TLS 1.3 needs one round trip for this.
- A certificate is an X.509 document that binds a **name** to a **public key**. It is signed by a **certificate authority (CA)**. Clients trust a set of root CAs, and a server normally sends its certificate plus the **intermediate** certificates that link it to a root. This list is the **chain**.
- Modern clients match the name they asked for against the certificate's **Subject Alternative Name (SAN)** list, not the old Common Name.
- A certificate has a validity period. Public CAs now issue short-lived certificates (Let's Encrypt issues 90-day certificates), so renewal is usually automated.
- **SNI** (Server Name Indication) lets the client say which hostname it wants during the handshake, so one IP address can host many HTTPS sites.
- Typical browser errors and their causes: **expired** certificate, **name mismatch** (the SAN list does not include the name used), **untrusted issuer** (a self-signed certificate or a missing intermediate), and a client **clock** that is badly wrong.

### In practice
- Show the certificate, issuer, dates and chain a server presents:

```bash
openssl s_client -connect example.com:443 -servername example.com -showcerts
```

- Print just the names and dates:

```bash
echo | openssl s_client -connect example.com:443 -servername example.com 2>/dev/null \
  | openssl x509 -noout -subject -issuer -dates -ext subjectAltName
```

- Force a specific version to test what a server accepts:

```bash
curl -v --tlsv1.2 --tls-max 1.2 https://example.com
```

### Common mistakes
- Installing only the server certificate and not the intermediate. Some clients cope and some fail, so the site works on one laptop and not another.
- Renewing a certificate but not reloading the web server, so the old certificate is still served.
- Clicking through certificate warnings. The warning means the client could not verify who it is talking to.
- Forgetting that a wrong date on a client or server breaks validation, just as it breaks Kerberos (Module 12).

### Key terms
- **TLS**: the protocol that encrypts and authenticates connections.
- **Certificate**: a signed document binding a name to a public key.
- **CA**: a certificate authority, a trusted issuer of certificates.
- **Chain**: the server, intermediate and root certificates that link a certificate to a trusted root.
- **SAN**: the list of names a certificate is valid for.

## Lesson 3: Email protocols: SMTP, IMAP, POP3

Email uses one protocol to send and two to read. Knowing which does what tells you where to look when mail fails.

### Key ideas
- **SMTP** (Simple Mail Transfer Protocol, RFC 5321) moves mail: from a client to its server, and from server to server. **IMAP** and **POP3** let a client read mail stored on a server.
- SMTP ports: **25** is server-to-server delivery. **587** is mail submission from users and apps, normally upgraded to TLS with STARTTLS. **465** is submission with TLS from the first byte (RFC 8314). Many ISPs and cloud providers block outbound port 25 from ordinary networks.
- **IMAP** (TCP 143, or **993** with TLS) keeps mail on the server and synchronizes folders and read state across devices. **POP3** (TCP 110, or **995** with TLS) normally downloads mail and removes it from the server.
- Finding where to deliver mail for `example.com` uses a DNS **MX record** (Module 9). Mail that goes missing is often a wrong or missing MX record.
- Sender-authentication records in DNS, **SPF**, **DKIM** and **DMARC**, let a receiving server check that a message really comes from the domain it claims. Messages that fail are often rejected or sent to spam.
- A mail server answers with numeric codes: **2xx** accepted, **4xx** temporary failure (the sender retries), **5xx** permanent failure (the sender gives up and returns a bounce).

### In practice
- Look up a domain's mail servers and its SPF record:

```bash
dig MX example.com +short
dig TXT example.com +short
```

- Test whether a mail server accepts connections on submission with TLS:

```bash
openssl s_client -connect mail.example.com:587 -starttls smtp
```

- Check the ports from Windows:

```powershell
Test-NetConnection mail.example.com -Port 587
Test-NetConnection mail.example.com -Port 993
```

### Common mistakes
- Confusing sending and receiving. A user who can read mail (IMAP works) may still be unable to send (SMTP blocked or wrongly set up).
- Sending mail over port 25 from a client and wondering why a firewall or provider blocks it. Clients should use 587 or 465.
- Setting up a mail server without SPF, DKIM and DMARC, then finding its mail goes to spam.
- Reading a `4xx` as a failure. It is a temporary condition and the sender will try again.

### Key terms
- **SMTP**: the protocol that sends and relays email.
- **IMAP**: a protocol for reading mail that stays on the server.
- **POP3**: a protocol for downloading mail from a server.
- **MX record**: a DNS record naming the servers that accept mail for a domain.
- **STARTTLS**: a command that upgrades a plain connection to TLS.

## Lesson 4: File transfer: FTP, SFTP, SMB

Three common ways to move files look alike to a user and are very different on the wire.

### Key ideas
- **FTP** (RFC 959) uses two connections: a **control** connection on TCP **21** for commands and a separate **data** connection for each transfer. In **active** mode the server connects back to the client (from port 20), which firewalls often block. In **passive** mode the client opens the data connection to a port the server names, so the server's firewall must allow that range.
- Plain FTP sends the username, password and files **in clear text**. Do not use it over untrusted networks.
- **FTPS** is FTP protected with TLS. **SFTP** is a different protocol: it runs inside an **SSH** session on TCP **22**, with one connection, so it passes firewalls easily. Despite the similar name, FTPS and SFTP are not compatible.
- **SMB** (Server Message Block) is the Windows file-sharing protocol, on TCP **445**. It provides shared folders, printers and permissions, and is used with Active Directory. SMB1 is obsolete and insecure and should be disabled; use SMB 3.x, which supports encryption.
- **TFTP** (UDP 69) is a minimal protocol with no authentication, used for network devices to load firmware and configuration on trusted networks.
- SMB is meant for the local network. Never expose TCP 445 to the internet.

### In practice
- Connect to an SFTP server and list, download and upload files:

```bash
sftp user@files.example.com
sftp> ls
sftp> get report.pdf
sftp> put notes.txt
```

- See the shares a Windows server offers and map one to a drive letter:

```powershell
Get-SmbShare
net use Z: \\fileserver\Projects
```

- Test that the SMB port is reachable:

```powershell
Test-NetConnection fileserver -Port 445
```

- Copy a Cisco IOS configuration to a TFTP server (a lab or trusted network only):

```text
Router# copy running-config tftp://192.0.2.10/r1-config.txt
```

### Common mistakes
- Using FTP across the internet and sending passwords in clear text.
- Opening port 21 on a firewall and wondering why transfers hang. Passive FTP needs its data port range open too.
- Assuming "secure FTP" means one thing. Ask whether it is SFTP (over SSH) or FTPS (over TLS) before configuring either side.
- Blaming permissions when a share is unreachable, when the cause is a blocked port 445 or a failed name lookup.

### Key terms
- **FTP**: a clear-text file transfer protocol with separate control and data connections.
- **SFTP**: file transfer over an SSH connection.
- **FTPS**: FTP protected with TLS.
- **SMB**: the Windows file and printer sharing protocol.
- **Passive mode**: an FTP mode in which the client opens the data connection.

## Lesson 5: Remote access: SSH, RDP, Telnet

Administrators manage servers and network devices from a distance. The protocol decides whether that session is protected.

### Key ideas
- **Telnet** (TCP **23**) gives a remote command line with **no encryption**. Everything, including passwords, crosses the network in clear text. Use it only to test whether a port is open, never to log in.
- **SSH** (RFC 4253, TCP **22**) is the secure replacement. It encrypts the session and authenticates the server with a **host key**, so the client can detect a changed or impersonated server. It also carries SFTP and port forwarding.
- SSH can log in with a **password** or with a **key pair**: the private key stays on the user's machine and the public key is placed on the server. Keys are stronger than passwords and cannot be guessed over the network.
- **RDP** (Remote Desktop Protocol) gives a full Windows desktop, on TCP **3389** (and UDP 3389). Use Network Level Authentication, strong passwords and multi-factor authentication, and do not expose 3389 directly to the internet. Reach it through a VPN or a gateway.
- Network devices are managed through **VTY lines**. A router or switch should accept SSH only, and the management access should be limited to trusted addresses.
- Remote access ports are among the most attacked on the internet. Exposing them is a deliberate decision, not a default.

### In practice
- Connect over SSH and create a key pair:

```bash
ssh admin@192.0.2.20
ssh-keygen -t ed25519
ssh-copy-id admin@192.0.2.20
```

- Enable SSH only on a Cisco IOS device:

```text
Router(config)# hostname R1
R1(config)# ip domain-name lab.example
R1(config)# crypto key generate rsa modulus 2048
R1(config)# ip ssh version 2
R1(config)# username admin secret ChangeMe-Now1
R1(config)# line vty 0 4
R1(config-line)# login local
R1(config-line)# transport input ssh
```

The password above is a placeholder. Use a strong, unique one.

- Start an RDP session from Windows and check the port first:

```powershell
Test-NetConnection server01 -Port 3389
mstsc /v:server01
```

### Common mistakes
- Accepting a changed SSH host key warning without checking why. It can mean the server was rebuilt, or that someone is intercepting the connection.
- Leaving `transport input telnet` or `all` on VTY lines, so passwords cross the network in clear text.
- Forwarding TCP 3389 from the internet to a server instead of requiring a VPN.
- Generating the RSA key on IOS before setting a hostname and domain name. IOS needs both to create the key.

### Key terms
- **SSH**: the encrypted protocol for remote command-line access and file transfer.
- **Telnet**: an unencrypted remote terminal protocol.
- **RDP**: Microsoft's remote desktop protocol.
- **Host key**: the key a server uses to prove its identity to SSH clients.
- **VTY line**: a virtual terminal line on a network device that accepts remote logins.
