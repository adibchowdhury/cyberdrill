# Module 13: Application Protocols

Everything below the application layer exists to carry application data. When a user says "the website is down", the fault can sit in DNS, in routing, in the web server, or in the protocol the browser and server speak to each other. This module covers the protocols people use every day: the web, the encryption that protects it, email, file transfer and remote access. For each one you will learn the ports, how the conversation works, and how to test it from the command line. The examples use an invented company, Larkfield Design, whose intranet is `intranet.corp.example.com`, whose mail server is `mail.corp.example.com` and whose file server is `fileserver`.

## Lesson 1: HTTP and HTTPS

On Monday a designer at Larkfield Design reports "the intranet is down". To find out whether that is true, and where the fault is, you need to know what actually happens between typing an address and seeing a page. The Hypertext Transfer Protocol (HTTP) is how browsers, apps and APIs ask servers for data, and HTTPS is the same conversation carried inside an encrypted connection. By the end of this lesson you should be able to read a request and a response, interpret a status code, and tell whether a failure happened before the web server was reached or inside it.

### Request and response

HTTP is a simple question-and-answer protocol. The client sends a **request** and the server sends back one **response**. A request has a **method** that says what to do, a **path** that says which resource, some **headers** that carry extra information such as the hostname and the kinds of content the client accepts, and sometimes a **body** carrying data. A response has a **status code**, headers and usually a body, which is the page, image or data that was asked for.

The method matters. `GET` reads a resource and should not change anything. `POST` sends data to be processed, as when a form is submitted. `PUT` replaces a resource, `DELETE` removes it, and `HEAD` is a `GET` that returns only the headers, which is handy for testing because it is small. For the intranet, opening the home page sends `GET /` with a header `Host: intranet.corp.example.com`, and that Host header is how one server can host several sites.

HTTP itself is **stateless**: each request stands alone, and the server does not remember the previous one. Websites that seem to remember you, for example by keeping you signed in, do it by exchanging small tokens called cookies in the headers. You do not need cookies to troubleshoot a network, but it explains why a page can fail for one user and work for another.

### Reading status codes

The status code is the quickest way to learn what went wrong, because its first digit gives the category. A **1xx** code is informational. A **2xx** code means success, and `200 OK` is the one you want. A **3xx** code is a redirect: the resource is elsewhere, as with `301` (moved permanently) and `302` (found, temporarily at another address). A **4xx** code means the client made a mistake: `403 Forbidden` means the server understood but refuses, and `404 Not Found` means the path does not exist. A **5xx** code means the server failed: `500` is a general error, `502 Bad Gateway` means a server acting as a go-between received a bad answer from the system behind it, and `503 Service Unavailable` means the service cannot take the request now.

This turns troubleshooting into a decision. Any status code at all, even `404` or `503`, proves that a request travelled across the network and something answered. The network path works. The fault is in the web or application tier, or in what was asked for. If no status code comes back, because the connection timed out or was refused, the request never completed, and the cause is lower down: the name, the route, a firewall or a service that is not running.

### What happens before the request

A request cannot be sent until two things have happened. First the browser must turn the name into an address, using DNS, which Module 9 covered. Second it must open a **TCP** connection to that address, which Module 8 described. HTTP uses TCP port **80** and HTTPS uses TCP port **443**. Only then does the client send the request. If DNS fails, the user sees a "server not found" message. If the TCP connection fails, they see a timeout or a refusal. Both look like "the site is down" to a user, even though the web server was never reached.

The protocol has changed over the years. HTTP/1.1 (RFC 9112) sends requests over a TCP connection one after another. HTTP/2 (RFC 9113) lets many requests share one connection at the same time, which is faster for pages built from many files. HTTP/3 (RFC 9114) runs over QUIC, which normally uses **UDP port 443**. All of them keep the same methods and status codes, so what you learn here applies to each.

### Why HTTPS exists

Plain HTTP is unencrypted. Anyone on the path between the client and the server, such as a coffee-shop network operator or a compromised router, can read the page, read what is typed into a form, and even change the response on the way. **HTTPS** is HTTP carried inside a TLS connection, which Lesson 2 explains. The HTTP conversation is identical, but it is protected, and the server proves who it is. Follow the diagram to see the TCP connection first, the TLS handshake second and the encrypted HTTP request third.

{{visual:https-tls}}

Because the encryption sits underneath, HTTPS adds a step that can fail on its own: the TLS handshake. A page that loads over HTTP and fails over HTTPS usually has a certificate problem, not a network one.

### In practice

Fetch only the headers of the intranet home page and read the status code. The `-I` option sends a `HEAD` request:

```bash
curl -I https://intranet.corp.example.com
```

A healthy answer starts with a line like `HTTP/2 200`. Watch the whole exchange, including the DNS lookup, the connection and the TLS handshake, with the verbose option:

```bash
curl -v https://intranet.corp.example.com
```

The lines beginning with `*` show what happened before the request and the lines with `>` and `<` show the request and the response. On Windows, check whether the port answers at all:

```powershell
Test-NetConnection -ComputerName intranet.corp.example.com -Port 443
```

`TcpTestSucceeded : True` means TCP connected. It says nothing about whether the web application is healthy, so follow it with `curl` to read the status code.

### Common mistakes

- Treating every error as "the network". A `502` or `503` means something reached a server and was answered, so the path works and the fault is in the web or application tier.
- Confusing a `404` (the server is fine, the path is wrong) with a connection failure (the server was never reached).
- Testing with a browser only. Browsers cache pages, follow redirects and use saved settings; `curl` shows what really happens.
- Assuming a page that works over HTTP but not HTTPS is a network fault. It is almost always a certificate or TLS setting.

### Key ideas

- A client sends a request (method, path, headers, optional body) and gets a response (status code, headers, usually a body).
- Status codes group by first digit: 2xx success, 3xx redirect, 4xx client error, 5xx server error. Any code proves the network path worked.
- Before a request, the client needs DNS and a TCP connection. HTTP uses TCP 80, HTTPS uses TCP 443, and HTTP/3 uses UDP 443.
- HTTP is unencrypted. HTTPS carries it inside TLS so that it cannot be read or changed on the way.
- `curl -I`, `curl -v` and `Test-NetConnection` show where in the chain a failure sits.

### Key terms

- **HTTP**: the protocol for requesting and delivering web resources.
- **Status code**: a three-digit result in every response.
- **Method**: the action requested, such as `GET` or `POST`.
- **Header**: a named piece of extra information in a request or response.
- **HTTPS**: HTTP carried inside a TLS-encrypted connection.

## Lesson 2: TLS and certificates

When the Larkfield designers open the intranet, a padlock appears in the browser. Behind that padlock is Transport Layer Security (TLS), the protocol that turns HTTP into HTTPS, and a **certificate** that the server presents. When it works nobody notices it. When it breaks, a full-page warning appears and people cannot get in. This lesson explains what TLS provides, what is in a certificate, how a client decides to trust one, and how to read the errors. By the end you should be able to look at a certificate error and say which of the usual causes it is.

### What TLS gives a connection

TLS gives a connection three properties. **Encryption** means nobody on the path can read the data. **Integrity** means nobody can change it without the change being noticed. **Authentication** means the client knows it is talking to the real server and not an impersonator. The third is the hardest to achieve and the reason certificates exist: encryption to a stranger is little use, so the client must be sure who is on the other end.

The current versions are **TLS 1.3** (RFC 8446) and **TLS 1.2**. TLS 1.0 and 1.1 are deprecated by RFC 8996, and the older SSL 2.0 and 3.0 are obsolete. People still say "SSL certificate" out of habit, but the protocol actually in use is TLS. Servers should offer 1.3 and 1.2, and nothing older.

### How the handshake works

Before any HTTP is sent, the client and server perform a **handshake**. The client says which versions and **cipher suites** it supports, a cipher suite being a named set of algorithms for the encryption. The server picks one and sends its certificate. The client checks the certificate, and then the two sides use public-key mathematics to agree on a shared secret that nobody watching can work out. From that secret both derive **session keys**, and from then on everything is encrypted with fast symmetric encryption. In TLS 1.3 this takes one round trip, which is part of why HTTPS is fast.

A useful extra is **SNI**, Server Name Indication. The client puts the hostname it wants in the first message, so a server with one IP address can choose the right certificate for `intranet.corp.example.com` rather than another site on the same address. This is why testing a TLS server by IP address alone can show the wrong certificate.

### What a certificate is and why it is trusted

A **certificate** is an X.509 document that binds a **name** to a **public key** and says how long that is valid. Anyone could write such a document, so it is **signed** by a **certificate authority (CA)**, an organisation that checks who is asking before it signs. Your operating system and browser come with a list of root CAs that they trust. A server does not usually use a certificate signed directly by a root. Instead the root signs an **intermediate** certificate, and the intermediate signs the server's certificate. The server sends its own certificate and the intermediates, and the client follows the signatures up to a root it already trusts. This list is the **chain**. If any link is missing, expired or not trusted, validation fails.

Two further checks happen. The name the client asked for must appear in the certificate's **Subject Alternative Name (SAN)** list. Older software read the Common Name instead, but modern clients use the SAN list only. And the current date must fall inside the certificate's validity period. Certificates expire on purpose, so that a stolen key does not stay useful forever. Public CAs have been shortening the lifetime: Let's Encrypt, a free CA, issues 90-day certificates by default, so renewal is normally automated rather than done by hand.

Larkfield's intranet might use a certificate from its own internal CA, which every company laptop is configured to trust. Outside visitors would see a warning for it, because their devices do not trust that CA. That is correct behaviour, not a fault.

### Reading certificate errors

Browsers describe the problem, and each wording points to a cause. An **expired** certificate means the validity period has passed, and the fix is to renew and install a new one. A **name mismatch** means the SAN list does not include the name the user typed, for example the certificate is for `intranet.corp.example.com` and the user went to `intranet`. An **untrusted issuer** means the chain does not end at a root the client trusts, as with a self-signed certificate or a missing intermediate. A badly wrong **clock** on the client or server can make a valid certificate look expired or not yet valid.

When only some users see the error, think about what differs between them: their trust list, their clock, or whether their client copes with a missing intermediate. Some clients fetch missing intermediates themselves, and some do not, which is why the same site can work on one laptop and fail on another.

### In practice

Show the certificate, issuer, dates and chain that a server presents. The `-servername` option sends SNI:

```bash
openssl s_client -connect intranet.corp.example.com:443 -servername intranet.corp.example.com -showcerts
```

Print only the names and dates, which is usually what you need:

```bash
echo | openssl s_client -connect intranet.corp.example.com:443 -servername intranet.corp.example.com 2>/dev/null \
  | openssl x509 -noout -subject -issuer -dates -ext subjectAltName
```

Check `notAfter` for the expiry date, and the SAN lines for the names covered. To test what a server accepts, force a version:

```bash
curl -v --tlsv1.2 --tls-max 1.2 https://intranet.corp.example.com
```

If that fails while the default works, the server may only offer TLS 1.3.

### Common mistakes

- Installing only the server certificate and not the intermediate. Some clients cope and some fail, so the site works on one laptop and not another.
- Renewing a certificate but not reloading the web server, so the old certificate is still served.
- Clicking through certificate warnings. The warning means the client could not verify who it is talking to.
- Forgetting that a wrong date on a client or server breaks validation, just as it breaks Kerberos (Module 12).

### Key ideas

- TLS gives encryption, integrity and authentication. TLS 1.3 and 1.2 are current; 1.0, 1.1 and SSL are obsolete.
- The handshake agrees a version and cipher suite, proves the server's identity with a certificate, and derives session keys. SNI lets one address host many sites.
- A certificate binds a name to a public key and is signed by a CA. The client follows the chain of signatures to a root it trusts.
- The client checks the SAN list for the name, the dates for validity, and the chain for trust.
- Expired, name mismatch, untrusted issuer and wrong clock cover most certificate errors.

### Key terms

- **TLS**: the protocol that encrypts and authenticates connections.
- **Certificate**: a signed document binding a name to a public key.
- **CA**: a certificate authority, a trusted issuer of certificates.
- **Chain**: the server, intermediate and root certificates that link a certificate to a trusted root.
- **SAN**: the list of names a certificate is valid for.
- **SNI**: the hostname the client sends during the handshake.

## Lesson 3: Email protocols: SMTP, IMAP, POP3

A Larkfield designer says: "I can read my email but my messages are not going out." That is possible, and not strange, once you know that email uses one protocol to send and two others to read. Email is built from several separate steps, and each step has its own protocol, port and failure. By the end of this lesson you should be able to follow a message from the sender's laptop to the recipient's screen, say which protocol handles each step, and decide where to look when mail fails.

### Sending: SMTP

**SMTP**, the Simple Mail Transfer Protocol (RFC 5321), moves mail. It does two jobs. A user's mail program or an application hands a message to its own mail server, and then servers pass the message on to each other until it reaches the recipient's server. SMTP is a push protocol: the sender pushes the message forward. It cannot be used to read mail.

Because the two jobs differ, they use different ports. **Port 25** is for server-to-server delivery. **Port 587** is for **submission**, where a user or an application hands mail to its server, and it is normally upgraded to TLS using a command called **STARTTLS**. **Port 465** also does submission, but with TLS from the first byte, as set out in RFC 8314. Clients should use 587 or 465. Many internet providers and cloud platforms block outbound port 25 from ordinary networks, to stop infected machines sending spam, so a client trying port 25 may simply time out.

A mail server answers each command with a numeric code, and the first digit tells you what to do. A **2xx** code means accepted. A **4xx** code is a temporary failure, such as a full mailbox or a busy server: the sending server will try again, usually for several days. A **5xx** code is a permanent failure, such as an unknown recipient: the sender gives up and returns a bounce message to the author.

### Finding the recipient's server: MX records

When Larkfield's server has a message for `someone@partner.example`, it needs to know which machine accepts mail for `partner.example`. It asks DNS for the **MX record** of that domain (Module 9). The MX record lists one or more mail servers with priorities. The sender tries the lowest number first and falls back to the others if it fails. A wrong MX record is a common reason mail goes missing: it points senders at a server that does not accept the domain's mail, so messages are delayed, bounce after several days, or reach a server nobody reads. If a domain has no MX record at all, a sender falls back to the domain's own address record, which is rarely what the domain owner intended.

### Reading: IMAP and POP3

To read mail, a client contacts the server where it is stored using one of two protocols. **IMAP** (TCP 143, or **993** with TLS from the start) leaves the mail on the server and synchronises folders and read state across devices. It suits people who read mail on a laptop, a phone and a web browser, because all show the same mailbox. **POP3** (TCP 110, or **995** with TLS) was designed to download mail and normally removes it from the server afterwards, which suits a single computer but leaves a second device with nothing. Most organisations use IMAP or a vendor's own protocol, and POP3 mostly survives in older setups.

Putting it together, a message from a Larkfield designer travels like this. The laptop submits it to `mail.corp.example.com` on port 587. That server looks up the MX record for the recipient's domain and sends the message on port 25 to the server named there. The recipient's mail program later fetches it with IMAP from that server. A failure at any step has its own symptom. Reading but not sending points to the submission step. Sending that bounces points to the recipient's server. Sending that vanishes points to MX or filtering.

### Proving who sent a message

SMTP has no built-in way to check that a message really comes from the address it claims, so anyone can forge the sender. Three DNS records help receiving servers check. **SPF** lists which servers may send mail for a domain. **DKIM** adds a cryptographic signature to each message, which the receiver verifies with a public key published in DNS. **DMARC** tells receivers what to do when SPF and DKIM fail, such as reject the message, and where to send reports. A company that sends mail without these often finds its messages in recipients' spam folders. All three are stored as DNS text records, which is why `dig TXT` is the tool for inspecting them: SPF sits at the domain itself, DMARC at the name `_dmarc` in front of the domain, and DKIM under `<selector>._domainkey` in front of the domain, where the selector is a label the sending service chooses.

### In practice

Look up a domain's mail servers and its SPF record:

```bash
dig MX corp.example.com +short
dig TXT corp.example.com +short
```

The first prints priority and server pairs, and the second prints the domain's text records, where the SPF record starts with `v=spf1`. Test whether the mail server accepts a TLS-protected submission connection:

```bash
openssl s_client -connect mail.corp.example.com:587 -starttls smtp
```

If you see a certificate and a `250` response after the handshake, the submission service works. From Windows, check the ports:

```powershell
Test-NetConnection mail.corp.example.com -Port 587
Test-NetConnection mail.corp.example.com -Port 993
```

`TcpTestSucceeded : True` on 993 and `False` on 587 matches the case where a user can read mail but not send it.

### Common mistakes

- Confusing sending and receiving. A user who can read mail (IMAP works) may still be unable to send (SMTP blocked or set up wrongly).
- Sending mail over port 25 from a client and wondering why a firewall or provider blocks it. Clients should use 587 or 465.
- Setting up a mail server without SPF, DKIM and DMARC, then finding its mail goes to spam.
- Reading a `4xx` code as a failure. It is a temporary condition and the sender will try again.

### Key ideas

- SMTP sends and relays mail. IMAP and POP3 read it. Each has its own ports and failures.
- SMTP uses 25 between servers and 587 or 465 for submission from users. IMAP uses 143 or 993, POP3 uses 110 or 995.
- Senders find a domain's mail servers through its MX record in DNS.
- Response codes: 2xx accepted, 4xx temporary (retry), 5xx permanent (bounce).
- SPF, DKIM and DMARC let receivers check that a message really comes from the domain it claims.

### Key terms

- **SMTP**: the protocol that sends and relays email.
- **IMAP**: a protocol for reading mail that stays on the server.
- **POP3**: a protocol for downloading mail from a server.
- **MX record**: a DNS record naming the servers that accept mail for a domain.
- **STARTTLS**: a command that upgrades a plain connection to TLS.
- **SPF, DKIM, DMARC**: DNS-based checks that a message really came from its claimed domain.

## Lesson 4: File transfer: FTP, SFTP, SMB

Larkfield Design has three file needs. Designers open shared project folders from a file server, a printer vendor wants to upload firmware files, and a contractor must send large artwork files to the company. All three are "moving files", and a user may call them all "the shared drive". On the wire they use very different protocols, with different ports, different security and different ways to fail. This lesson explains FTP, SFTP, FTPS, SMB and TFTP, and when each is the right tool. By the end you should be able to name the protocol behind a file transfer, say whether it is safe on a given network, and open the correct firewall port.

### FTP: two connections and clear text

**FTP**, the File Transfer Protocol (RFC 959), is one of the oldest protocols still in use. Its defining feature is that it uses two connections. A **control** connection on TCP port **21** carries commands such as "log in" and "list the folder". A separate **data** connection is opened for each file transfer or directory listing. The two-connection design makes firewalls awkward, and there are two ways to arrange the data connection.

In **active** mode, the client tells the server which port to use, and the server connects back to the client, from port 20. A firewall in front of the client sees an unexpected incoming connection and normally blocks it. In **passive** mode, the client asks the server to name a port, and the client opens the data connection to it. Passive mode works better through client-side firewalls, but now the server's firewall must allow a whole range of ports, which must be configured and kept in step with the server's settings.

The bigger problem is that plain FTP sends the username, password and files in **clear text**. Anyone on the path can read them. FTP is acceptable only on a trusted network, or not at all.

### SFTP and FTPS: two different secure options

Two protocols have names that look alike and are not compatible. **FTPS** is FTP protected with TLS, so it keeps the two-connection design with encryption added. **SFTP** is a different protocol altogether that runs inside an **SSH** session (Lesson 5) on TCP port **22**. It uses a single connection, which makes it easy to pass through firewalls, and it authenticates with a password or an SSH key. When someone says "secure FTP", ask which one they mean before you configure either end: a client set to FTPS cannot talk to an SFTP server. For a contractor sending artwork files, SFTP is usually the simpler choice, since it needs only port 22 and an account.

### SMB: the Windows file-sharing protocol

The shared project folders use **SMB**, Server Message Block, on TCP port **445**. SMB lets a computer open, read and write files on another as if they were local, and it also carries printer sharing and permissions. With Active Directory, a user signs in once and gets access to the shares their account is allowed to use. When a designer opens `\\fileserver\Projects`, their computer resolves the name, connects to port 445, authenticates and then reads and writes files over the same connection.

SMB has versions. SMB1 is obsolete and insecure, and should be disabled. SMB 3.x is current and supports encryption of the traffic. SMB is built for the local network, and TCP 445 should never be exposed to the internet, where it is a frequent target. Staff who work from home should reach file servers through a VPN, not through an open port.

Permissions add a second layer. A user needs both **share** permissions and **NTFS** file permissions to allow access, and the more restrictive of the two wins. When a share is unreachable, check the network first: can the name resolve, and is port 445 reachable? A permissions error means the connection already worked.

### TFTP: simple and unprotected

**TFTP**, the Trivial File Transfer Protocol, uses UDP port 69. It has no authentication and no encryption, and it is deliberately minimal. Network devices use it to load firmware and configuration files, because it needs very little code. Use it only on trusted networks, such as a lab or a management network, and never for anything sensitive. Because it runs over UDP, it also does its own simple error handling: the file is sent in small numbered blocks, and each block must be acknowledged before the next is sent. That is fine for a configuration file crossing one switch, and slow for anything large. If you find TFTP open on a server that faces the internet, treat it as a mistake to close, since anyone can ask it for files.

### Choosing the right protocol

The quickest way to choose is to start from what the people involved need and from where the traffic travels. Inside the building, between Windows computers and a Windows server, use SMB, because it integrates with the accounts and permissions you already manage. Across the internet, use SFTP, because it is encrypted and needs only one open port. Use FTPS only when another organisation insists on it, and plain FTP not at all. Keep TFTP for devices on a management network. The table lists the same choices side by side.

| Need | Use | Port | Why |
| --- | --- | --- | --- |
| Staff open shared folders | SMB 3 | TCP 445 | Built into Windows, works with AD permissions |
| Send files to or from outside | SFTP | TCP 22 | One connection, encrypted, easy firewall rule |
| A partner demands FTP with TLS | FTPS | TCP 21 plus data ports | Compatibility with older systems |
| Network device loads firmware | TFTP | UDP 69 | Simple, trusted network only |

### In practice

Connect to an SFTP server and list, download and upload files:

```bash
sftp contractor@files.corp.example.com
sftp> ls
sftp> get report.pdf
sftp> put notes.txt
```

`get` copies a file from the server to you and `put` copies one the other way. See the shares a Windows server offers and map one to a drive letter:

```powershell
Get-SmbShare
net use Z: \\fileserver\Projects
```

`Get-SmbShare` runs on the server. `net use` runs on the client and gives the share a drive letter. Test that the SMB port is reachable:

```powershell
Test-NetConnection fileserver -Port 445
```

Copy a Cisco IOS configuration to a TFTP server, in a lab or on a trusted network only:

```text
Router# copy running-config tftp://192.0.2.10/r1-config.txt
```

### Common mistakes

- Using FTP across the internet and sending passwords in clear text.
- Opening port 21 on a firewall and wondering why transfers hang. Passive FTP needs its data port range open too.
- Assuming "secure FTP" means one thing. Ask whether it is SFTP (over SSH) or FTPS (over TLS) before configuring either side.
- Blaming permissions when a share is unreachable, when the cause is a blocked port 445 or a failed name lookup.

### Key ideas

- FTP uses a control connection on TCP 21 and a separate data connection. Active mode has the server connect back, passive mode has the client connect to a server port. It sends everything in clear text.
- FTPS is FTP over TLS. SFTP is a different protocol over SSH on TCP 22. They are not compatible.
- SMB on TCP 445 is the Windows file-sharing protocol. Disable SMB1, use SMB 3 and never expose 445 to the internet.
- TFTP on UDP 69 has no authentication and suits only trusted networks such as device configuration.
- Check name resolution and the port before blaming permissions.

### Key terms

- **FTP**: a clear-text file transfer protocol with separate control and data connections.
- **SFTP**: file transfer over an SSH connection.
- **FTPS**: FTP protected with TLS.
- **SMB**: the Windows file and printer sharing protocol.
- **Passive mode**: an FTP mode in which the client opens the data connection.
- **TFTP**: a minimal, unauthenticated file transfer protocol on UDP 69.

## Lesson 5: Remote access: SSH, RDP, Telnet

Administrators rarely stand next to the machines they manage. At Larkfield Design, the file server is in a rack on Floor 1, the switches are in cabinets, and the administrator often works from home. Remote access protocols let you reach a command line or a desktop from a distance. The protocol you choose decides whether the session, including your password, is protected from anyone on the path. By the end of this lesson you should be able to choose between Telnet, SSH and RDP, explain how SSH proves who it is talking to, and set up a switch or router so that only secure remote access works.

### Telnet: remote access without protection

**Telnet** (TCP port **23**) was the original way to get a remote command line. It has no encryption at all. Everything you type, including your username and password, and everything the device prints, crosses the network as readable text. Anyone who can capture the traffic can read the password. Telnet should therefore never be used to log in. There is one remaining use: testing whether a TCP port is open, by connecting to it and seeing whether a connection is made.

### SSH: the secure replacement

**SSH**, Secure Shell, (RFC 4253 describes its transport layer) uses TCP port **22**. It encrypts the whole session, so a captured SSH session looks like noise. It also solves a problem Telnet never addressed: knowing you are connected to the real device. When you first connect, the server presents a **host key**, and the client stores a fingerprint of it. On later visits the client compares what the server presents with what it stored. If the key changes, the client warns you, because it could mean the server was rebuilt, or that something is sitting between you and the server and impersonating it.

SSH can authenticate the user in two ways. With a **password**, you type it, and it travels inside the encrypted session. With a **key pair**, you create two linked keys: the **private key** stays on your computer and is never shared, and the **public key** is placed on the server. At login the client proves it holds the private key without sending it. Keys are stronger than passwords because they cannot be guessed over the network, and they allow automation without a password in a script. Protect the private key with a passphrase.

SSH is also a carrier. It transports SFTP file transfers, as Lesson 4 described, and it can forward other ports through its encrypted tunnel. That is useful for an administrator who needs to reach a web page on a server that is only listening locally: the SSH connection carries the web traffic inside it. The same power means SSH access should be controlled as carefully as the server itself, with key logins, limited accounts and logs that someone reads.

### RDP: a whole Windows desktop

Sometimes a command line is not enough, and you need the graphical desktop. **RDP**, the Remote Desktop Protocol, gives you a full Windows desktop, using TCP port **3389** and also UDP 3389. It is how administrators reach Windows servers and how some staff reach their office computers from home.

Exposure is the main risk. A server with RDP open directly to the internet is attacked continuously, with automated password guessing within minutes. Use **Network Level Authentication**, which makes the user authenticate before a desktop session is created. Use strong passwords and multi-factor authentication. And do not forward TCP 3389 from the internet to a server. Instead, reach it through a VPN or a remote desktop gateway, so that the port is only open to people who have already proved who they are.

### Securing network devices

Routers and switches accept remote logins on **VTY lines**, virtual terminal lines that exist inside the device. A secure setup turns on SSH and refuses everything else. The device first needs a hostname and a domain name, because IOS uses them to name the RSA key it generates. After that you generate the key, require SSH version 2, create a local user, and tell the VTY lines to log in with that user and to accept only SSH. You should also limit which source addresses may reach the lines, so that only the management network can try.

### Choosing between them

The choice follows from what you need to see and how far the traffic travels. If a command line is enough, SSH is the answer for Linux servers and for routers and switches, and it is lighter than a desktop session. If you must use a Windows graphical tool, use RDP, but put it behind a VPN or gateway. Telnet has no place in daily work, and the only legitimate reason to see it is as a quick way to find out whether a port accepts connections. When you are unsure, ask whether the session would be safe if someone were recording the network cable: if not, pick the encrypted protocol. The table summarises this.

| Task | Use | Port |
| --- | --- | --- |
| Command line on a server or network device | SSH | TCP 22 |
| Full Windows desktop | RDP, behind a VPN or gateway | TCP and UDP 3389 |
| Check whether a port is open | Telnet client or `Test-NetConnection` | any |
| Log in remotely over Telnet | Never | TCP 23 |

### In practice

Connect to a server over SSH, create a key pair and install the public key:

```bash
ssh admin@192.0.2.20
ssh-keygen -t ed25519
ssh-copy-id admin@192.0.2.20
```

`ssh-keygen` creates the pair, and `ssh-copy-id` places the public key on the server so later logins use it. Enable SSH only on a Cisco IOS device:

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

The password above is a placeholder, so use a strong, unique one. `login local` checks the local user, and `transport input ssh` rejects Telnet. Start an RDP session from Windows, checking the port first:

```powershell
Test-NetConnection server01 -Port 3389
mstsc /v:server01
```

### Common mistakes

- Accepting a changed SSH host key warning without checking why. It can mean the server was rebuilt, or that someone is intercepting the connection.
- Leaving `transport input telnet` or `all` on VTY lines, so passwords cross the network in clear text.
- Forwarding TCP 3389 from the internet to a server instead of requiring a VPN.
- Generating the RSA key on IOS before setting a hostname and domain name. IOS needs both to create the key.

### Key ideas

- Telnet (TCP 23) has no encryption, and passwords cross the network as readable text. Use SSH instead.
- SSH (TCP 22) encrypts the session and proves the server's identity with a host key. A changed host key needs an explanation.
- SSH logs in with a password or, better, a key pair: the private key stays with the user and the public key goes on the server.
- RDP (TCP and UDP 3389) gives a Windows desktop. Use NLA and MFA, and reach it through a VPN or gateway, never directly from the internet.
- Network devices accept remote logins on VTY lines, which should allow SSH only from trusted addresses.

### Key terms

- **SSH**: the encrypted protocol for remote command-line access and file transfer.
- **Telnet**: an unencrypted remote terminal protocol.
- **RDP**: Microsoft's remote desktop protocol.
- **Host key**: the key a server uses to prove its identity to SSH clients.
- **Key pair**: a private key kept by the user and a matching public key placed on the server.
- **VTY line**: a virtual terminal line on a network device that accepts remote logins.
