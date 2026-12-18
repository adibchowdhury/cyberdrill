# Module 23: VPNs and Remote Access

Remote access is one of the most attacked doors into an organisation. A VPN gateway sits on the internet, accepts logins from anywhere and, once a user is in, often reaches most of the internal network. MITRE ATT&CK lists External Remote Services (T1133) and Valid Accounts (T1078) among the ways attackers get in, and VPN gateways are a regular target for vulnerability exploitation. This module explains what a VPN does, how the main VPN families (IPsec, TLS and WireGuard) differ, how to authenticate remote users properly, and how to decide on split tunnelling, logging and policy. It is written for defenders who choose, configure and review remote access for systems they are responsible for.

## Lesson 1: How VPNs protect traffic

A virtual private network (VPN) builds an encrypted tunnel between two points across a network you do not trust, usually the internet. Traffic inside the tunnel is hidden from anyone on the path and cannot be changed without detection.

### Key ideas
- A VPN gives three protections: **confidentiality** (encryption, so eavesdroppers see only ciphertext), **integrity** (tampering is detected) and **authentication** (each end proves who it is). These map directly onto the CIA triad.
- **Remote access VPN:** one user's device connects to the organisation's gateway. **Site-to-site VPN:** two gateways join two networks, such as a head office and a branch, and users notice nothing.
- A VPN protects traffic **in transit between the endpoints**. It does not protect the endpoint itself. A user on a malware-infected laptop who connects to the VPN gives the malware a path into the network.
- A VPN is not anonymity or a security product for the user's whole life. The VPN gateway can see the traffic once it is decrypted, which is exactly what a corporate gateway is for.
- Encapsulation is what makes a tunnel work: the original packet is encrypted and wrapped inside a new packet addressed to the VPN gateway. The gateway unwraps it and forwards the original.
- A VPN gateway is an internet-facing system. Treat it like a web server in a DMZ: patch it quickly, restrict its management interface, log it and monitor it.

### In practice
- On a Windows laptop, list the VPN connections configured for the current user:

```powershell
Get-VpnConnection | Select-Object Name, ServerAddress, TunnelType, AuthenticationMethod
```

- On Linux, a connected tunnel appears as a network interface with its own addresses and routes. Check both:

```bash
ip -brief address
ip route
```

- From a defender's view, ask the same three questions about any VPN: who can connect, what can they reach once connected, and what is logged.

### Common mistakes
- Believing "we have a VPN" means remote access is secure. A VPN with weak authentication or no patching is an open door with encryption on it.
- Giving VPN users access to the whole internal network. Remote users should reach only what their job needs, using the zones from the segmentation module.
- Treating a connected device as trusted. A VPN proves who the user is, not that the device is healthy.
- Leaving old VPN appliances unpatched because they "still work".

### Key terms
- **VPN:** an encrypted tunnel across an untrusted network.
- **Tunnel:** the encrypted path between two VPN endpoints.
- **Remote access VPN:** a VPN from a single user device to a gateway.
- **Site-to-site VPN:** a VPN that joins two networks through their gateways.
- **Encapsulation:** wrapping one packet inside another.

## Lesson 2: IPsec and TLS VPNs

The two long-established VPN families are IPsec and TLS. Many firewalls and appliances offer both, so a defender needs to recognise each one and know where it fits.

### Key ideas
- **IPsec** is a suite of protocols that secures traffic at the IP layer. Its two main building blocks are **IKE** (Internet Key Exchange), which authenticates the peers and agrees keys, and **ESP** (Encapsulating Security Payload, IP protocol 50), which encrypts and authenticates the data. Current designs use **IKEv2** (RFC 7296).
- IPsec normally uses UDP 500 for IKE. When a NAT device is between the peers, it switches to UDP 4500 (**NAT traversal**) so ESP packets can pass.
- IPsec has two modes. **Tunnel mode** encrypts the whole original packet and adds a new IP header; it is used for site-to-site VPNs and most remote access. **Transport mode** protects only the payload and keeps the original header; it is used host to host.
- A **TLS VPN** (sometimes called an SSL VPN) uses the same TLS protocol as HTTPS, normally on TCP 443. Because port 443 is almost always open, it works from hotel, café and home networks that block other ports. OpenVPN is a well-known open-source example, and most commercial firewalls include their own TLS VPN client.
- TLS VPNs come in two styles: a **full client** that creates a virtual network adapter and routes traffic through it, and a **portal** (clientless) that publishes only specific web applications through the browser. A portal exposes far less of the network.
- Both families are sound when configured with modern settings. Problems come from old protocol versions, weak authentication, unpatched gateways and over-broad access, not from the family itself.
- Old options to retire include PPTP (broken), L2TP without IPsec (no encryption), IKEv1 aggressive mode with a pre-shared key, and old TLS versions. Use IKEv2 or TLS 1.2 or later (TLS 1.3 where supported), and strong ciphers such as AES-GCM.
- Pre-shared keys shared by many users are weak. Use certificates or an identity provider so each user has their own credential.

### In practice
- Check the gateway's public exposure from outside your network, with authorisation, to confirm only the intended VPN ports answer:

```bash
nmap -Pn -sU -p 500,4500 203.0.113.10
nmap -Pn -sT -p 443 203.0.113.10
```

- On a Linux gateway running strongSwan, list the active IPsec security associations:

```bash
sudo swanctl --list-sas
```

- On a Windows client, create an IKEv2 connection that requires encryption with the built-in VPN client (the cipher suites themselves are set on the gateway and in the connection IPsec policy):

```powershell
Add-VpnConnection -Name "HQ-IKEv2" -ServerAddress "vpn.example.com" `
  -TunnelType IKEv2 -AuthenticationMethod Eap -EncryptionLevel Required
```

- When you review a firewall's VPN settings, record: the VPN type, IKE or TLS version, cipher suites, authentication method, which networks the tunnel can reach, and the firmware version.

### Common mistakes
- Leaving the default or an old IKEv1 policy enabled alongside the new one, so an attacker or a misconfigured client negotiates the weak option.
- Using one pre-shared key for every remote user. When one person leaves, or the key leaks, everyone is affected.
- Exposing the VPN management interface on the same public address as the VPN service.
- Using the same hostname and port for the VPN portal and for internal applications without checking what the portal publishes.
- Forgetting site-to-site tunnels. A branch tunnel that reaches the whole head office is a lateral movement path.

### Key terms
- **IPsec:** a protocol suite that secures traffic at the IP layer.
- **IKE:** the protocol that authenticates peers and negotiates keys for IPsec.
- **ESP:** the IPsec protocol that encrypts and authenticates packets.
- **NAT traversal:** wrapping IPsec in UDP 4500 so it works through NAT.
- **TLS VPN:** a VPN that uses TLS, usually over TCP 443.
- **Clientless VPN:** a browser-based portal that publishes specific applications.

## Lesson 3: WireGuard and modern designs

WireGuard is a newer VPN protocol designed to be small, fast and easy to audit. It is built into the Linux kernel (since version 5.6) and available for Windows, macOS, Android and iOS.

### Key ideas
- WireGuard uses a fixed set of modern cryptography: Curve25519 for key exchange, ChaCha20-Poly1305 for encryption and authentication, and BLAKE2s for hashing. There is no cipher negotiation, which removes the chance of a downgrade to a weak option.
- Each device has a **key pair**. A peer is identified by its **public key**. You allow a peer by adding its public key to the configuration. There are no passwords and no certificate authority built in.
- WireGuard runs over **UDP**, on a port you choose (51820 is the common convention). It stays silent to packets that do not come from a known peer, so it does not reply to port scans.
- Each peer has an **AllowedIPs** list. It acts as both a routing table (which traffic goes to this peer) and a filter (which source addresses this peer may use). It is the main control for what a remote user can reach.
- The protocol itself is small. That helps auditing, but it also means features that businesses expect, such as user login, MFA, group policy and device checks, are **not part of WireGuard**. Commercial and open-source products add them on top. A bare WireGuard setup with a key file on a laptop is only as safe as that file.
- Design choices to know about: **hub-and-spoke** (users connect to one gateway) and **mesh** (devices connect to each other, often managed by a service). The same security questions apply to both: who is allowed, what can they reach, and how is access removed?
- Newer designs sit between a VPN and zero trust. Instead of joining the whole network, an identity-aware proxy or **ZTNA** (zero trust network access) service gives each user access to individual applications after checking identity and device health.

### In practice
- Generate a key pair on the device that will use it. The private key never leaves that device:

```bash
umask 077
wg genkey | tee privatekey | wg pubkey > publickey
```

- A minimal gateway configuration, using documentation addresses. The `AllowedIPs` line limits what this peer can send and receive:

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

- Bring the interface up and check the peers and their last handshake:

```bash
sudo wg-quick up wg0
sudo wg show
```

- Pair the tunnel with firewall rules on the gateway so a remote peer can reach only the intended server, not the whole network (nftables example, documentation addresses):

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

### Key terms
- **WireGuard:** a modern, small VPN protocol with fixed cryptography.
- **Public key / private key:** the key pair that identifies a WireGuard peer.
- **AllowedIPs:** the list of addresses a peer may use and be routed to.
- **ZTNA:** zero trust network access; per-application access after identity and device checks.
- **Hub-and-spoke:** a design where all users connect to a central gateway.

## Lesson 4: Authentication, MFA and device checks for remote users

The VPN gateway is a login page on the internet. Stolen, guessed and reused passwords are a common way in, so how users prove who they are matters more than which protocol you pick.

### Key ideas
- Never use shared accounts or shared passwords for remote access. Each person needs their own identity, so logs show who connected and access can be removed individually.
- Connect the VPN to your central identity system (directory or identity provider) using RADIUS, LDAP, SAML or OpenID Connect. Joiners, movers and leavers are then handled in one place.
- Require **multi-factor authentication (MFA)** for every remote access login. NIST SP 800-63B describes authenticator types and their strengths.
- Not all MFA is equal. SMS codes and push approvals can be phished or abused. **MFA fatigue** (MITRE ATT&CK T1621) means an attacker repeatedly triggers push prompts until the user taps Approve. Prefer phishing-resistant methods such as FIDO2 security keys or passkeys, and number-matching for push prompts where hardware keys are not possible.
- **Certificates** on managed devices can authenticate the device as well as the user, so a stolen password alone is not enough.
- **Device posture checks** test the device before granting access: is the disk encrypted, is the operating system patched, is endpoint protection running, is the device managed and enrolled? Devices that fail go to a restricted network or are denied.
- **Least privilege:** map users to groups, and groups to the resources they need. A finance user does not need to reach the build servers.
- Use short sessions, re-authentication for sensitive actions and account lockout or rate limiting on the gateway to slow password guessing and spraying.
- Set a plan for revoking access fast: disabling the identity should end the VPN session and block reconnection.

### In practice
- Review sign-in logs for patterns that suggest password spraying or stolen credentials: many users failing from one address, one user succeeding from two distant locations within minutes, or successful logins at unusual hours.
- On a Linux gateway using a RADIUS server, test that a user can authenticate and that the server enforces MFA (using an account you own):

```bash
radtest testuser 'testpassword' 127.0.0.1 0 testing123
```

- On Windows, check which accounts are in the group that grants remote access, and look for stale ones:

```powershell
Get-ADGroupMember -Identity "VPN-Users" |
  Get-ADUser -Properties LastLogonDate, Enabled |
  Select-Object SamAccountName, Enabled, LastLogonDate
```

- Write the access rule as a single sentence an auditor can read: "Members of Finance-Staff, on a managed and encrypted device, with a hardware key, may reach the finance application server on TCP 443."

### Common mistakes
- Turning on MFA for administrators only. Every remote user can be a way in.
- Allowing an MFA bypass for "trusted" networks without checking what that network is.
- Leaving local gateway accounts, a built-in admin or a test account, outside the MFA policy.
- Checking device posture only at login. A device can become unhealthy while connected.
- Treating a successful MFA prompt as proof of a legitimate user without watching for unusual locations or repeated prompts.

### Key terms
- **MFA:** multi-factor authentication; two or more different kinds of proof.
- **Phishing-resistant MFA:** authentication bound to the real site, such as FIDO2.
- **MFA fatigue:** flooding a user with push prompts until they approve one.
- **RADIUS:** a protocol that lets network devices check logins against a central server.
- **Device posture:** the health and management state of a device.

## Lesson 5: Split tunnelling, logging and policy

Once the design is chosen, you decide how traffic flows, what to record and what the rules for staff are.

### Key ideas
- **Full tunnel:** all of the user's traffic goes through the VPN. The organisation's web filtering, DNS filtering and logging apply to everything, but the gateway carries all the load and home users' streaming and video calls use company bandwidth.
- **Split tunnel:** only traffic for the organisation's networks goes through the VPN; other traffic goes straight to the internet. It saves bandwidth and works better for cloud services, but traffic outside the tunnel is not inspected or filtered by the organisation.
- The security concern with split tunnelling is that the device is on the internet and the corporate network at once. A compromised home network or malware on the device could reach the internal network through the VPN.
- A common compromise is **split tunnelling with controls**: send corporate and risky traffic through the tunnel, send trusted cloud services directly, and rely on an endpoint agent, DNS filtering and host firewall on the device to cover the rest.
- Make sure **DNS** is handled on purpose. If the tunnel does not carry DNS, internal names fail or leak. If the device keeps using the home router's DNS for everything, DNS filtering is bypassed.
- **Logging:** record each connection's user, device, source public address, assigned VPN address, start and end time, bytes transferred and the result of authentication and posture checks. Send those logs to the central log platform or SIEM, and alert on suspicious patterns.
- A written **remote access policy** says who may use remote access, on which devices, with which controls, what is prohibited (sharing credentials, connecting on unmanaged devices, installing unapproved VPN software) and what happens when the rules are broken. It should be short enough for staff to read.
- Review it regularly. Remove stale accounts, check that rules still match job roles, test that you can disconnect a user, and review gateway patch status.

### In practice
- Check what a client will actually route through the tunnel. On Windows, list the routes and the tunnel's split-tunnel setting:

```powershell
Get-VpnConnection -Name "HQ-IKEv2" | Select-Object Name, SplitTunneling
Get-NetRoute -AddressFamily IPv4 | Sort-Object RouteMetric | Select-Object -First 10
```

- On a WireGuard client, a full tunnel uses `AllowedIPs = 0.0.0.0/0, ::/0`, and a split tunnel lists only the internal ranges:

```ini
# Split tunnel: only the internal ranges go through the VPN
[Peer]
PublicKey = <gateway public key>
Endpoint = 203.0.113.10:51820
AllowedIPs = 192.0.2.0/24
```

- Search your logs for events to alert on: a VPN login from a country where you have no staff, a user connecting twice from different places, a user connecting outside working hours and then accessing many servers, and repeated failed logins followed by a success.
- Apply a simple recommendation format in your report: the risk, the control, the cost to the user, and who owns it.

### Common mistakes
- Choosing split or full tunnel without asking what the organisation needs to inspect. The answer depends on risk, bandwidth and what other controls run on the device.
- Forgetting that DNS needs its own decision.
- Collecting logs but never reading them. Logs need an owner and alerts.
- Writing a policy no one can follow, such as banning home Wi-Fi.
- Not testing revocation. Disabling an account that does not end an active session leaves a gap.

### Key terms
- **Full tunnel:** all device traffic goes through the VPN.
- **Split tunnel:** only selected traffic goes through the VPN.
- **DNS leak:** DNS queries that bypass the intended resolver.
- **SIEM:** a platform that collects and analyses security logs.
- **Remote access policy:** the written rules for who may connect remotely and how.
