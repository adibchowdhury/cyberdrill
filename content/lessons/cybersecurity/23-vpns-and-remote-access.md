# Module 23: VPNs and Remote Access

Remote access is one of the most attacked doors into an organisation. A VPN gateway sits on the internet, accepts logins from anywhere and, once a user is in, often reaches most of the internal network. MITRE ATT&CK lists External Remote Services (T1133) and Valid Accounts (T1078) among the ways attackers get in, and VPN gateways are a regular target for vulnerability exploitation. This module explains what a VPN does, how the main VPN families (IPsec, TLS and WireGuard) differ, how to authenticate remote users properly, and how to decide on split tunnelling, logging and policy. It is written for defenders who choose, configure and review remote access for systems they are responsible for.

## Lesson 1: How VPNs protect traffic

Alder & Finch is an accounting firm with sixty staff. Its client files and accounting system live on servers in the office, and the firm has just agreed that people may work from home two days a week. Helen, a bookkeeper, will open the finance application from her kitchen table, over her own broadband and a Wi-Fi router she has never configured. The firm cannot put a locked door around that connection. A virtual private network, or VPN, is the standard answer: it builds a protected path across the internet between Helen's laptop and the office. By the end of this lesson you should be able to say what a VPN protects, what it does not, and which questions to ask about any VPN you are asked to review.

### The problem a VPN solves

When Helen's laptop sends a request to the office, the data crosses her home router, her internet provider and many networks beyond, all run by other people. Anyone with access to one of those points could in principle read the traffic or alter it on the way. Many applications encrypt their own traffic, but not all do, and an internal finance system may have been built on the assumption that it is only ever reached from inside the office. The firm also wants Helen's laptop to be treated as if it were on the office network, so that it can reach the file server and the finance application at their private addresses, which are not reachable from the internet at all.

A VPN deals with both needs. It creates a **tunnel**, an encrypted path between two **endpoints**, which are the two ends of the connection: here, Helen's laptop and the firm's VPN gateway, a device or server at the office edge that accepts VPN connections. Everything the laptop sends to the office goes into the tunnel, and the gateway delivers it to the inside network as if the laptop were there.

### How a tunnel works

The method is called **encapsulation**. The laptop takes the original packet, addressed to the finance server at 192.0.2.10, and encrypts all of it. It then puts the encrypted bytes inside a new packet, addressed to the gateway at 203.0.113.10, a public address. The routers on the internet see only this outer packet, so all they learn is that Helen's laptop is talking to the firm's gateway. The gateway receives it, decrypts it, takes out the original packet and forwards it to 192.0.2.10. The reply makes the same journey in reverse. The inner address 192.0.2.10 is a private address that the internet cannot route, and the tunnel carries it safely across.

Before the tunnel carries anything, the two ends **authenticate**: each proves who it is, so that Helen's laptop knows it is talking to the real gateway and the gateway knows who is calling. They then agree on secret keys that only they know. Authentication is as important as encryption, because an encrypted tunnel to the wrong party is worth nothing.

### What a VPN protects, and what it does not

A VPN gives three protections, and the first two are properties from the CIA triad (confidentiality, integrity and availability) that you met earlier in the path. **Confidentiality** means that eavesdroppers on the path see only scrambled bytes. **Integrity** means that if anyone alters the traffic on the way, the receiver detects it and discards the packet. **Authentication** means each end has proved its identity.

These protections cover the traffic **in transit between the two endpoints**, and nothing else. A VPN does not check whether the laptop is clean. If Helen's laptop is infected with malware and she connects, the VPN faithfully carries whatever that malware sends straight into the office network, and the malware now has the same path that Helen has. Nor does a VPN stop at the gateway: the gateway sees the traffic in decrypted form, which is exactly what you want for a company gateway, since that is where your firewall rules, logs and monitoring can look at it. It also means a VPN is not a tool for anonymity. The operator of the gateway can see everything that comes out of the tunnel.

### Two shapes of VPN

A **remote access VPN** connects one user's device to the organisation's gateway, as in Helen's case. A **site-to-site VPN** connects two whole networks through their gateways. If Alder & Finch opens a branch office in another town, a site-to-site VPN between the two offices' gateways lets all of the branch's computers reach head office, and nobody at the branch has to do anything on their own computer. Users do not notice it at all. The same security questions apply to both.

### The gateway is an exposed system

Every VPN needs a gateway, and the gateway has to be reachable from the internet, because Helen could be anywhere. It is therefore one of the most exposed systems the firm owns, and attackers know it. MITRE ATT&CK, the public catalogue of attacker techniques, lists External Remote Services (T1133) and Valid Accounts (T1078) among the ways an attacker gets into an organisation. Flaws in VPN products are found and exploited regularly. So you treat a VPN gateway like a public web server: you patch it quickly, you keep its management interface away from the internet, you log what it does and you watch those logs.

### In practice

On a Windows laptop, this lists the VPN connections configured for the current user. It shows the gateway name, the tunnel type and how the user authenticates, which are the first things a review needs:

```powershell
Get-VpnConnection | Select-Object Name, ServerAddress, TunnelType, AuthenticationMethod
```

On Linux, a connected tunnel appears as a network interface with its own address, and routes that send traffic to it. List both:

```bash
ip -brief address
ip route
```

For any VPN, ask the same three questions: who can connect, what can they reach once connected, and what is logged? At Alder & Finch the honest answers might be: all sixty staff with a password, the entire office network, and nothing. That is a VPN that is encrypted, and not yet secure.

### Common mistakes
- Believing "we have a VPN" means remote access is secure. A VPN with weak authentication or no patching is an open door with encryption on it.
- Giving VPN users access to the whole internal network. Remote users should reach only what their job needs, using the zones from the segmentation module.
- Treating a connected device as trusted. A VPN proves who the user is, not that the device is healthy.
- Leaving old VPN appliances unpatched because they "still work".

### Key ideas

- A VPN builds an encrypted tunnel between two endpoints across a network you do not trust, and gives confidentiality, integrity and authentication.
- Encapsulation wraps the original packet, encrypted, inside a new packet addressed to the gateway, which unwraps it and forwards the original.
- A remote access VPN joins one device to a gateway. A site-to-site VPN joins two networks.
- A VPN protects traffic in transit only. It does not make the connecting device safe, and it is not anonymity.
- The gateway faces the internet, so patch it quickly, protect its management interface, and log and monitor it.

### Key terms
- **VPN:** an encrypted tunnel across an untrusted network.
- **Tunnel:** the encrypted path between two VPN endpoints.
- **Remote access VPN:** a VPN from a single user device to a gateway.
- **Site-to-site VPN:** a VPN that joins two networks through their gateways.
- **Encapsulation:** wrapping one packet inside another.

## Lesson 2: IPsec and TLS VPNs

When Alder & Finch asks vendors for a VPN, every quote lists the same two families: IPsec and TLS. Both have been in use for decades, most firewalls offer both, and the choice affects what works from a hotel network, how much of the office a user can reach and what you must keep up to date. By the end of this lesson you should be able to describe how each family works, name the ports it needs, and recognise old settings that should be switched off.

### How IPsec works

**IPsec** is not a single protocol but a suite of them that protects traffic at the IP layer, the layer that carries addresses. Two parts matter most. **IKE**, the Internet Key Exchange, is the conversation that happens first: the two peers prove who they are and agree on keys. **ESP**, the Encapsulating Security Payload, is IP protocol number 50, and it is what encrypts and authenticates each data packet once keys exist. Current designs use **IKEv2**, defined in RFC 7296, which is simpler and more reliable than the first version. The result of the IKE conversation is a **security association**, a record of the keys and settings both sides will use for the tunnel.

IKE normally uses UDP port 500. A problem appears when one of the peers is behind a home router that does **NAT**, network address translation, which rewrites addresses. ESP packets have no port numbers for the router to track, so they often get lost. The fix is **NAT traversal**: the peers detect the NAT and move all of their traffic into UDP port 4500, which routers handle without difficulty.

IPsec has two modes. In **tunnel mode** the whole original packet is encrypted and wrapped in a new one with a new IP header, as described in Lesson 1. It is used for site-to-site links and most remote access. In **transport mode** only the payload is protected and the original header stays, which suits two hosts talking directly to each other.

### How TLS VPNs work

A **TLS VPN**, often called an SSL VPN after TLS's older name, uses the same protocol that protects HTTPS web traffic, usually on TCP port 443. That is its main advantage. Hotel, café and airport networks often block everything except web traffic, and port 443 nearly always gets through. OpenVPN is a well-known open-source example, and most commercial firewalls ship their own TLS VPN client.

TLS VPNs come in two styles. A **full client** is a program installed on the laptop that creates a virtual network adapter and sends traffic for the office networks through it, much like IPsec does. A **portal**, or **clientless** VPN, needs no installation: Helen signs in on a web page, and the page offers links to specific applications that the gateway relays for her. A portal exposes far less of the network, because the user only ever reaches the applications published on it, which makes it a good fit for contractors or for staff on personal devices.

### Which one for Alder & Finch

Think about Helen's three likely situations. At home on her own broadband, either family works. On a train or in a hotel that blocks unusual traffic, the TLS VPN is more likely to connect, because it looks like ordinary web browsing. A contractor who needs only the timesheet system, using their own laptop, is a good candidate for the portal, since there is no need to put an unmanaged computer on the office network at all. For the link to the branch office, a site-to-site IPsec tunnel between the two gateways is the natural choice, because no person is involved in signing in. Many firms run more than one style side by side, and each one needs the same care.

### Choosing and hardening

Neither family is better in itself. Both are sound when configured with modern settings, and both are dangerous when they are not. Trouble comes from old protocol versions, weak authentication, unpatched gateways and access that is too wide, not from the family. Some options should simply be retired. PPTP is broken and should not be used. L2TP without IPsec provides no encryption on its own. IKEv1 in aggressive mode with a pre-shared key lets an attacker capture material from the handshake and guess the key offline. Old TLS versions have known weaknesses. Use IKEv2, or TLS 1.2 or later, with TLS 1.3 where the products support it, and strong ciphers such as AES in GCM mode.

The other decision is how users prove who they are. A **pre-shared key** is one secret that every peer knows. It is fine for a link between two offices that are managed by the same team, but a poor choice for people: when one person leaves, or the key leaks, everyone is affected and the key has to change for all of them. Use individual certificates, or sign in through the firm's identity system, so that each person has their own credential, which Lesson 4 covers.

### In practice

Test from outside your network, with authorisation, which VPN ports answer. For IPsec you expect UDP 500 and 4500, and for a TLS VPN TCP 443. UDP scans need elevated rights, so run the first one with `sudo`. `-Pn` skips host discovery and `-sU` and `-sT` select UDP and TCP scans:

```bash
sudo nmap -Pn -sU -p 500,4500 203.0.113.10
nmap -Pn -sT -p 443 203.0.113.10
```

If other ports answer, such as the management web page on 8443, that is a finding. On a Linux gateway that runs strongSwan, an open-source IPsec implementation, list the active security associations to see who is connected and with which settings:

```bash
sudo swanctl --list-sas
```

On a Windows client, this creates an IKEv2 connection that requires encryption and uses EAP, a framework that lets the gateway ask for a username and password or a certificate. The cipher suites themselves are chosen by the gateway and by the connection's IPsec policy:

```powershell
Add-VpnConnection -Name "HQ-IKEv2" -ServerAddress "vpn.example.com" `
  -TunnelType IKEv2 -AuthenticationMethod Eap -EncryptionLevel Required
```

When you review a firewall's VPN settings, record the VPN type, the IKE or TLS version, the cipher suites, the authentication method, which networks the tunnel can reach and the firmware version. That one-page record is what makes the next review quick.

### Common mistakes
- Leaving the default or an old IKEv1 policy enabled alongside the new one, so an attacker or a misconfigured client negotiates the weak option.
- Using one pre-shared key for every remote user. When one person leaves, or the key leaks, everyone is affected.
- Exposing the VPN management interface on the same public address as the VPN service.
- Using the same hostname and port for the VPN portal and for internal applications without checking what the portal publishes.
- Forgetting site-to-site tunnels. A branch tunnel that reaches the whole head office is a lateral movement path.

### Key ideas

- IPsec secures traffic at the IP layer. IKE authenticates peers and agrees keys, and ESP encrypts the data. Use IKEv2.
- IPsec uses UDP 500, and UDP 4500 when NAT is in the way. Tunnel mode wraps the whole packet, and transport mode protects only the payload.
- A TLS VPN uses TLS, normally on TCP 443, so it works on networks that block other ports. A full client reaches networks, and a portal publishes only selected applications.
- Both families are sound when modern and dangerous when old: retire PPTP, L2TP without IPsec, IKEv1 aggressive mode with a pre-shared key and old TLS versions.
- Give each user their own credential. A single shared pre-shared key does not scale to people.

### Key terms
- **IPsec:** a protocol suite that secures traffic at the IP layer.
- **IKE:** the protocol that authenticates peers and negotiates keys for IPsec.
- **ESP:** the IPsec protocol that encrypts and authenticates packets.
- **NAT traversal:** wrapping IPsec in UDP 4500 so it works through NAT.
- **TLS VPN:** a VPN that uses TLS, usually over TCP 443.
- **Clientless VPN:** a browser-based portal that publishes specific applications.

## Lesson 3: WireGuard and modern designs

IPsec and TLS VPNs carry decades of options, and every option is something to configure correctly and something that can be misconfigured. WireGuard is a newer VPN protocol built on the opposite idea: do one job, with a small fixed set of modern choices. It is built into the Linux kernel from version 5.6 and has apps for Windows, macOS, Android and iOS. By the end of this lesson you should understand how a WireGuard peer is identified, how the AllowedIPs setting controls access, what WireGuard leaves out on purpose, and how newer designs go beyond the VPN idea.

### One fixed set of cryptography

An IPsec or TLS gateway negotiates which algorithms to use, which gives an attacker a chance to push both sides towards a weak option, called a **downgrade**. WireGuard does not negotiate. It uses one modern set: Curve25519 to agree on keys, ChaCha20-Poly1305 to encrypt and authenticate the data, and BLAKE2s for hashing. If one of these is ever found to be weak, the protocol gets a new version, rather than every deployment carrying a list of old options. The protocol is also deliberately small, which leaves less for a security reviewer to examine than in most VPN software.

### Keys identify peers

In WireGuard, every device has a **key pair**: a **private key** that never leaves the device, and a **public key** that can be shared freely. A peer is identified by its public key and nothing else. To let Helen's laptop connect, you add the laptop's public key to the gateway's configuration. There are no passwords and no certificate authority involved. WireGuard runs over **UDP** on a port you choose, and WireGuard's own examples use 51820, so this lesson does too. A gateway stays silent when it receives a packet that does not come from a known key, so an ordinary port scan gets no reply and the service is hard to discover.

### AllowedIPs: routing and filtering in one setting

Each peer entry has an **AllowedIPs** list, and it does two jobs. First, it is a routing table: traffic for those addresses is sent to that peer. Second, it is a filter: the gateway accepts packets from that peer only if their source address is in the list. On the gateway, giving Helen's entry `AllowedIPs = 10.20.0.11/32` means she can only appear as the single address 10.20.0.11, and a stolen laptop cannot pretend to be another peer. On Helen's laptop, the same setting on the gateway's entry lists the networks that should go through the tunnel, which makes it the main control for what a remote user can reach, and it comes back in Lesson 5.

### What WireGuard leaves out

Because the protocol is small, many things businesses expect are not part of it. There is no user login, no multi-factor authentication, no groups, no device health check and no central log. A bare WireGuard setup is a key file on a laptop, and it is exactly as safe as that file. If the laptop is stolen, whoever has the private key has Helen's access, and nothing asks for a second factor. Commercial products and open-source management tools add those features on top, and that is the work you should check when someone proposes WireGuard for a company. Ask how keys are issued and revoked, where the logs go and how a person is tied to a key.

### Hub-and-spoke, mesh and zero trust

There are two common layouts. In **hub-and-spoke**, every user connects to one central gateway, which is how Alder & Finch works. In a **mesh**, devices connect straight to each other, usually with a service that distributes the keys. The security questions are the same for both: who is allowed, what can they reach, and how is access taken away?

A newer approach goes a step further. Instead of placing a remote user on the network, **zero trust network access (ZTNA)** services check the user's identity and the device's health for each request, then connect the user to one specific application and nothing else. If Helen only needs the finance application, that is all she can reach, and a stolen laptop exposes one application, not the whole network. ZTNA is also often delivered through an identity-aware proxy, a gateway that makes that per-application decision.

### Removing a peer

Because a peer is only a public key, leaving the firm is handled by deleting that key from the gateway's configuration, and for a mesh from every device that listed it. Nothing expires by itself. If Helen's laptop is lost on a Friday and nobody removes its public key, the finder holds a working key to the office until someone does. A WireGuard setup therefore needs a written step for removing a key and a record of whose key is whose, such as the comment line above the peer in the configuration file.

### In practice

Generate the key pair on the device that will use it, so the private key never travels. `umask 077` makes new files readable only by their owner, and `wg pubkey` derives the public key from the private one:

```bash
umask 077
wg genkey | tee privatekey | wg pubkey > publickey
```

A minimal gateway configuration, using documentation addresses, looks like this. The `AllowedIPs` line limits what this peer can send and receive:

```ini
# /etc/wireguard/wg0.conf on the gateway
[Interface]
Address = 10.20.0.1/24
ListenPort = 51820
PrivateKey = <gateway private key>

[Peer]
# Helen's laptop
PublicKey = <laptop public key>
AllowedIPs = 10.20.0.11/32
```

Bring the interface up, then check the peers. The "latest handshake" line shows when each peer last connected, which is how you tell who is really using the tunnel:

```bash
sudo wg-quick up wg0
sudo wg show
```

WireGuard decides who may connect, but not what they may reach once they are inside. Add firewall rules for the `wg0` interface so a remote peer can reach the finance server and nothing else. This nftables example assumes a `forward` chain already exists, and it uses the documentation address of the finance server:

```bash
sudo nft add rule inet filter forward iifname "wg0" ip daddr 192.0.2.10 tcp dport 443 accept
sudo nft add rule inet filter forward iifname "wg0" log drop
```

### Common mistakes
- Treating WireGuard as a complete remote access solution. Key distribution, revocation, MFA and logging need a plan.
- Copying the same private key to several devices, so you cannot tell them apart or remove one.
- Setting `AllowedIPs = 0.0.0.0/0` on a gateway peer entry, which allows that peer to claim any source address.
- Forgetting to remove a peer's public key when a user leaves.
- Skipping firewall rules for the `wg0` interface because "the VPN is trusted".

### Key ideas

- WireGuard uses one fixed set of modern cryptography, with no negotiation and so no downgrade.
- Each device has a key pair, and a peer is identified by its public key. The private key stays on the device.
- AllowedIPs works as both a routing table and a source filter, and it is the main control for what a peer can reach.
- WireGuard has no logins, MFA, groups, device checks or logging, so a deployment must add them and plan key issue and revocation.
- Hub-and-spoke and mesh layouts raise the same questions: who is allowed, what can they reach, and how is access removed?
- ZTNA gives each user access to individual applications after identity and device checks, instead of joining them to the network.
- Firewall rules on the VPN interface decide what a connected peer can reach.

### Key terms
- **WireGuard:** a modern, small VPN protocol with fixed cryptography.
- **Public key / private key:** the key pair that identifies a WireGuard peer.
- **AllowedIPs:** the list of addresses a peer may use and be routed to.
- **ZTNA:** zero trust network access; per-application access after identity and device checks.
- **Hub-and-spoke:** a design where all users connect to a central gateway.

## Lesson 4: Authentication, MFA and device checks for remote users

The VPN gateway is, in effect, a login page on the internet, open to everyone in the world at every hour. An attacker does not need to break the encryption if they can sign in with a password that was stolen, guessed or reused from another breach. So how users prove who they are matters more than which protocol you chose. By the end of this lesson you should be able to explain what a good remote access login looks like, why some kinds of multi-factor authentication are stronger than others, and how to limit what a connected user and device can reach.

### One person, one identity

Never share accounts or passwords for remote access. If four people use one login called "remote", the logs cannot say which of them connected, and when one of them leaves you cannot remove their access without disrupting the others. Each person needs their own identity, and the VPN should check it against the firm's central identity system, the directory or identity provider that already knows who is employed. Gateways talk to it with protocols such as **RADIUS**, which lets a network device check a login against a central server, **LDAP**, which queries a directory, and SAML or OpenID Connect, which hand the sign-in to an identity provider. The benefit is that when Helen changes role or leaves, one change in one place affects her VPN access too.

### Multi-factor authentication

A password is something the user knows. **Multi-factor authentication (MFA)** adds a second kind of proof, such as something the user has, like a phone or a hardware key, or something the user is, like a fingerprint. A stolen password then is not enough. Require MFA for every remote access login, not only for administrators, since any remote user can be the way in. NIST SP 800-63B describes the types of authenticator and how strong each is.

The strength of MFA varies a great deal. A code sent by SMS can be intercepted, for example through SIM swapping, and a code typed into a fake login page can be used by the attacker immediately. Push notifications that ask "Approve this sign-in?" can be abused through **MFA fatigue**, which MITRE lists as T1621: the attacker, who already has the password, triggers prompt after prompt, perhaps at night, until a tired user taps Approve just to make it stop. Stronger choices exist. **Phishing-resistant MFA**, such as FIDO2 security keys and passkeys, is tied to the real website's name, so it simply refuses to work on a fake page. Where hardware keys are not possible, number matching, in which the user must type the number shown on the login screen into the phone, defeats blind approval.

### Checking the device as well as the person

A correct password and a correct code prove that the person is probably Helen. They say nothing about the laptop. **Certificates** installed on managed devices allow the gateway to check the device as well as the user, so that a stolen password used from an unknown computer fails. **Device posture checks** go further. Before granting access, the gateway or the endpoint agent tests whether the disk is encrypted, the operating system is patched, the endpoint protection is running and the device is enrolled in the firm's management system. A device that fails is sent to a restricted network that offers only update servers, or it is refused. Checking only at login is not enough, because a device can become unhealthy while connected, so good setups check again during the session.

### Least privilege and fast removal

Authentication answers who you are, and the next step is what you may reach. Map users to groups and groups to resources, so that a finance user can reach the finance application and nothing else, and does not see the build servers. This is least privilege applied to the network, and Lesson 3 of the firewall module showed the rule form it takes. Add short sessions and a fresh login for sensitive actions, and set the gateway to slow down or lock repeated failed logins, which hinders password guessing and password spraying, where one common password is tried against many accounts.

Finally, plan removal. When someone leaves or a laptop is lost, disabling the identity should end any active VPN session and block reconnection straight away. Test that, because on some products a disabled account stays connected until its session expires.

### In practice

Review the sign-in logs for patterns that suggest password spraying or stolen credentials: many different users failing from one address, one user succeeding from two distant places within minutes, or successful logins at unusual hours.

On a Linux gateway that uses a RADIUS server, you can test with an account you own that authentication works and that the server enforces its policy. The arguments are the user, the password, the server, the port number and the shared secret, here a test value:

```bash
radtest testuser 'testpassword' 127.0.0.1 0 testing123
```

On Windows, list who is in the group that grants VPN access and look for stale accounts, such as people who have not signed in for months or accounts that are disabled but still in the group:

```powershell
Get-ADGroupMember -Identity "VPN-Users" |
  Get-ADUser -Properties LastLogonDate, Enabled |
  Select-Object SamAccountName, Enabled, LastLogonDate
```

Write the access rule as a single sentence an auditor can read: "Members of Finance-Staff, on a managed and encrypted device, with a hardware key, may reach the finance application server on TCP 443." If you cannot write the rule that plainly, the policy is probably too vague.

### Common mistakes
- Turning on MFA for administrators only. Every remote user can be a way in.
- Allowing an MFA bypass for "trusted" networks without checking what that network is.
- Leaving local gateway accounts, a built-in admin or a test account, outside the MFA policy.
- Checking device posture only at login. A device can become unhealthy while connected.
- Treating a successful MFA prompt as proof of a legitimate user without watching for unusual locations or repeated prompts.

### Key ideas

- Every remote user needs their own identity, checked against the central identity system through RADIUS, LDAP, SAML or OpenID Connect.
- Require MFA for all remote logins. SMS codes and plain push approvals can be phished or worn down by MFA fatigue.
- Prefer phishing-resistant MFA such as FIDO2 keys and passkeys, or number matching where that is not possible.
- Certificates and device posture checks test the device as well as the person, and should be repeated during the session.
- Give users access to only the resources their job needs, slow guessing with lockout or rate limits and test that disabling an account ends its session.

### Key terms
- **MFA:** multi-factor authentication; two or more different kinds of proof.
- **Phishing-resistant MFA:** authentication bound to the real site, such as FIDO2.
- **MFA fatigue:** flooding a user with push prompts until they approve one.
- **RADIUS:** a protocol that lets network devices check logins against a central server.
- **Device posture:** the health and management state of a device.

## Lesson 5: Split tunnelling, logging and policy

Once Alder & Finch has chosen a VPN and a way to sign in, three more decisions remain. Should all of Helen's traffic go through the office, or only the traffic meant for the office? What should the gateway record? And what are the written rules for staff? These choices decide how much you can see and how well the system works for the people using it. By the end of this lesson you should be able to weigh full and split tunnelling, handle DNS deliberately, name the log fields worth keeping and describe what a short remote access policy contains.

### Full tunnel and split tunnel

With a **full tunnel**, all of the user's traffic goes through the VPN. When Helen opens a news site, the request goes to the office gateway first and out to the internet from there. The firm's web filtering, DNS filtering and logging then apply to everything she does on that laptop. The price is that the gateway has to carry all of it, and Helen's video calls and streaming music use the firm's internet bandwidth and add delay.

With a **split tunnel**, only traffic for the firm's own networks goes through the VPN, and everything else goes straight from her home router to the internet. It saves bandwidth and is quicker for cloud services, which are reachable directly anyway. The cost is visibility: traffic outside the tunnel is not inspected or filtered by the firm. There is also a subtler risk. The laptop is on the internet and on the firm's network at the same moment, so malware that reaches it through the home network could use the open VPN to reach the office.

Many organisations land on a middle path: split tunnelling with controls. Corporate traffic and risky categories go through the tunnel, trusted cloud services go straight out, and an endpoint agent, a DNS filter and the laptop's own firewall protect the rest. The right answer depends on risk, bandwidth and which other controls run on the device, so decide it on purpose and write it down.

### Deciding about DNS

**DNS**, the system that turns names into addresses, needs its own decision, because it can quietly work differently from the rest of the traffic. If the tunnel does not carry DNS queries, the laptop asks the home router's resolver for internal names such as finance.alderfinch.example, which either fails or leaks the names to an outside party. If the laptop keeps using the home resolver for everything, any DNS filtering the firm paid for is bypassed. A query that escapes the resolver you meant it to use is called a **DNS leak**. A good setup sends internal names, and usually all names, to the firm's resolver while the tunnel is up.

### What the gateway should log

Logs are what let you answer questions after a problem. For each connection, record the user, the device, the public address the connection came from, the VPN address the gateway assigned, the start and end times, the bytes transferred, and the result of the authentication and device checks. Send those logs to the central log platform, or **SIEM**, which collects logs from many sources and raises alerts. Collecting logs is the easy part. Give them an owner and some alerts, or nobody will read them. Useful alerts include a login from a country where the firm has no staff, one user connected twice from two places, a user who connects outside working hours and then touches many servers, and a run of failed logins that ends in a success.

### A policy people can follow

The **remote access policy** is the written rules. It says who may use remote access, on which devices, and with which controls, such as MFA and device checks. It lists what is forbidden: sharing credentials, connecting from unmanaged devices and installing unapproved VPN software. It says what happens when the rules are broken. Keep it short enough that staff will read it, and make sure staff can actually follow it. A rule that bans home Wi-Fi sounds strict, but nobody can follow it and everyone will ignore the rest of the document as well.

Policies decay, so review them. On a regular schedule, remove stale accounts, check that group memberships still match job roles, test that you can disconnect a user within minutes, and confirm that the gateway is on a current software version.

### In practice

On a Windows client, check whether a connection uses split tunnelling, and look at the routing table to see where traffic really goes. In the routes, an entry for 0.0.0.0/0 pointing at the tunnel interface means a full tunnel:

```powershell
Get-VpnConnection -Name "HQ-IKEv2" | Select-Object Name, SplitTunneling
Get-NetRoute -AddressFamily IPv4 | Sort-Object RouteMetric | Select-Object -First 10
```

On a WireGuard client, a full tunnel uses `AllowedIPs = 0.0.0.0/0, ::/0`, which sends all IPv4 and IPv6 traffic into the tunnel. A split tunnel lists only the internal ranges:

```ini
# Split tunnel: only the internal ranges go through the VPN
[Peer]
PublicKey = <gateway public key>
Endpoint = 203.0.113.10:51820
AllowedIPs = 192.0.2.0/24
```

In a review or a report, present each recommendation in the same four parts: the risk, the control, the cost to the user and who owns it. For example: the risk is that a split tunnel bypasses web filtering, the control is DNS filtering on the laptop, the cost is a small agent on every device, and the owner is the IT manager.

### Common mistakes
- Choosing split or full tunnel without asking what the organisation needs to inspect. The answer depends on risk, bandwidth and what other controls run on the device.
- Forgetting that DNS needs its own decision.
- Collecting logs but never reading them. Logs need an owner and alerts.
- Writing a policy no one can follow, such as banning home Wi-Fi.
- Not testing revocation. Disabling an account that does not end an active session leaves a gap.

### Key ideas

- A full tunnel sends all traffic through the VPN, giving full filtering and logging at the cost of bandwidth. A split tunnel sends only office traffic, which is faster but leaves the rest uninspected.
- Split tunnelling puts the device on the internet and the office network at once, so add endpoint, DNS and host firewall controls.
- Decide how DNS works on purpose, to avoid broken internal names and DNS leaks.
- Log the user, device, addresses, times, bytes and check results, send them to a SIEM and alert on suspicious patterns.
- A short, followable remote access policy plus regular reviews and tested revocation keeps the system sound.

### Key terms
- **Full tunnel:** all device traffic goes through the VPN.
- **Split tunnel:** only selected traffic goes through the VPN.
- **DNS leak:** DNS queries that bypass the intended resolver.
- **SIEM:** a platform that collects and analyses security logs.
- **Remote access policy:** the written rules for who may connect remotely and how.
