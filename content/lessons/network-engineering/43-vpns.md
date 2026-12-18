# Module 43: VPNs

A virtual private network (VPN) carries private traffic across a network you do not control, usually the internet, inside an encrypted and authenticated tunnel. Companies use VPNs to join branch offices to headquarters and to let staff work safely from anywhere. This module covers why VPNs exist, the main ideas of IPsec, site-to-site tunnels, remote access VPNs including SSL/TLS VPNs, and how to troubleshoot a tunnel that will not come up or will not pass traffic. Examples use Cisco IOS syntax and invented networks. Public addresses come from the documentation ranges (`198.51.100.0/24` and `203.0.113.0/24`), which are never used on the real internet. Other vendors use different syntax for the same ideas, so check your product's documentation before you type a command on a real device.

## Lesson 1: Why VPNs exist

A VPN lets two private networks, or a person and a private network, communicate as if they were directly connected, even though the traffic crosses the public internet.

### Key ideas
- **The internet is not private.** Packets pass through many networks owned by others. Without protection, they can be read or altered along the way.
- **A VPN protects three things.** Confidentiality (others cannot read the data), integrity (changes are detected) and authentication (each end proves who it is).
- **The tunnel wraps the original packet.** The original packet is encrypted and placed inside a new packet addressed between the two VPN endpoints. Private addresses, such as `10.1.0.0/16`, are carried inside, so they never need to be routable on the internet.
- **Two common uses.** A site-to-site VPN joins two networks, with the tunnel between two devices. A remote access VPN connects one user's computer to a network.
- **A VPN is cheaper than a private line.** A leased line or MPLS service gives a dedicated path with a guaranteed service level. A VPN over ordinary internet access costs less, but the path quality is not guaranteed.
- **A VPN does not make the other end safe.** It protects traffic in transit. A compromised laptop on a VPN can still bring malware to the office network, so access rules still apply behind the tunnel.
- **Not all VPNs are encrypted.** Some technologies, such as GRE, build a tunnel without any protection. They are often combined with IPsec when privacy is needed.

### In practice
A branch office with the private network `10.2.0.0/16` and a router at `198.51.100.2` needs to reach headquarters, `10.1.0.0/16`, whose router is at `203.0.113.2`. Staff at the branch open files on a headquarters server at `10.1.5.20`. The branch router encrypts the packet, wraps it in a new packet from `198.51.100.2` to `203.0.113.2`, and sends it over the internet. The headquarters router unwraps and decrypts it, then delivers it to `10.1.5.20`. Anyone who captures the packet on the way sees only the two outer addresses and encrypted data.

### Common mistakes
- Believing a VPN hides everything. The outer addresses, packet sizes and timing are still visible.
- Using overlapping private ranges at both ends. If both sites use `10.1.0.0/16`, a router cannot tell which side an address belongs to.
- Treating GRE as secure because it is called a tunnel.
- Giving VPN users full access to the network instead of only what they need.

### Key terms
- **VPN**: a private, protected connection over a shared or public network.
- **Tunnel**: traffic wrapped inside other packets between two endpoints.
- **Site-to-site VPN**: a tunnel that joins two networks.
- **Remote access VPN**: a connection from one user's device to a network.
- **Encapsulation**: placing one packet inside another.

## Lesson 2: IPsec concepts

IPsec is a set of standards for protecting IP traffic. It is the most common basis for site-to-site VPNs and is also used for remote access.

{{visual:ipsec-ike-esp}}

### Key ideas
- **IPsec works at the network layer.** It protects IP packets, so it can secure any application that uses IP without changing the application.
- **ESP is the protocol normally used.** Encapsulating Security Payload (IP protocol 50) provides encryption, integrity and authentication. Authentication Header (IP protocol 51) gives integrity without encryption and is rarely used.
- **IKE sets up the keys.** The Internet Key Exchange protocol (IKE) lets two devices authenticate each other and agree on keys, using UDP port 500. IKEv2 (RFC 7296) is the current version, and IKEv1 is older.
- **Two stages.** First the peers build an IKE security association (SA) that protects their negotiation. Cisco IOS with IKEv1 calls this phase 1. Then they build IPsec SAs, which carry the data. This is phase 2, called a child SA in IKEv2.
- **A security association is one direction.** Each tunnel has a pair of IPsec SAs, one for each direction.
- **Peers must agree on parameters.** These include the encryption algorithm (such as AES), the integrity algorithm (such as SHA-256), the Diffie-Hellman group used to create keys, and the way each side proves its identity.
- **Authentication is by pre-shared key or certificate.** A pre-shared key is simple but must be long, random and kept secret. Certificates scale better and avoid a shared secret.
- **Two modes.** Tunnel mode wraps the whole original packet in a new IP header and is used for site-to-site VPNs. Transport mode protects only the payload and keeps the original header, and is used between two hosts.
- **NAT traversal.** If a NAT device sits between the peers, IKE and ESP are wrapped in UDP port 4500, because plain ESP has no port numbers for NAT to translate.
- **Keys are replaced regularly.** Lifetimes limit how much data is protected by one key. Perfect forward secrecy (PFS) generates fresh key material, so a stolen key does not expose older traffic.

### In practice
The pieces are visible on Cisco IOS. Phase 1 settings (an IKEv1 ISAKMP policy), the pre-shared key and the phase 2 transform set:

```text
crypto isakmp policy 10
 encryption aes 256
 hash sha256
 authentication pre-share
 group 14
 lifetime 86400
!
crypto isakmp key Use-A-Long-Random-Key address 198.51.100.2
!
crypto ipsec transform-set TS-AES esp-aes 256 esp-sha256-hmac
 mode tunnel
```

The key text above is only an example. In real use, generate a long random secret and store it in a password manager. New designs should prefer IKEv2, and Cisco documents its own IKEv2 configuration with proposals, policies and profiles. The ideas are the same.

### Common mistakes
- Settings that do not match at both ends, such as different DH groups.
- Using weak or short pre-shared keys, or the same key for every site.
- Choosing outdated algorithms. Avoid DES and 3DES, and check current vendor and NIST guidance.
- Blocking UDP 500, UDP 4500 or protocol 50 on a firewall in front of the VPN device.
- Forgetting that NAT between the peers needs NAT traversal.

### Key terms
- **IPsec**: a suite of protocols that protects IP traffic.
- **ESP**: the IPsec protocol that encrypts and authenticates packets.
- **IKE**: the protocol that authenticates the peers and negotiates keys.
- **Security association (SA)**: the agreed keys and settings for one direction of protected traffic.
- **Perfect forward secrecy**: creating new key material so past traffic stays safe if a key is later stolen.

## Lesson 3: Site-to-site VPNs

A site-to-site VPN joins two or more networks permanently, so users never have to start a connection themselves.

### Key ideas
- **Two VPN gateways do the work.** A router or firewall at each site encrypts traffic leaving for the other site and decrypts what arrives. Computers do not need any VPN software.
- **Interesting traffic starts the tunnel.** In a policy-based VPN, an access list selects which traffic is to be protected. Packets that match cause the tunnel to be built, and the two sites must write mirrored lists: the source of one is the destination of the other.
- **Route-based VPNs use a tunnel interface.** The tunnel is a virtual interface, and the routing table decides what goes into it. This works with dynamic routing and is easier to grow.
- **Traffic to the other site must be routed and exempt from NAT.** If the branch router translates `10.2.0.0/16` to its public address before encryption, the traffic no longer matches the VPN rule. Add a NAT exemption for traffic between the sites.
- **Plan addressing first.** Each site needs its own non-overlapping range, and each gateway needs a stable public address, or a name that resolves to it.
- **Hub-and-spoke or full mesh.** In hub-and-spoke, each branch connects to headquarters and branch-to-branch traffic passes through the hub. A full mesh gives every pair a tunnel but needs many more of them.
- **Plan for failure.** A second tunnel over another internet link, or dead peer detection, lets traffic move when one path fails.

### In practice
A policy-based IPsec VPN on the branch router. The access list names the traffic to protect, and the crypto map joins it to the peer and the transform set from the previous lesson:

```text
ip access-list extended VPN-TRAFFIC
 permit ip 10.2.0.0 0.0.255.255 10.1.0.0 0.0.255.255
!
crypto map BRANCH-MAP 10 ipsec-isakmp
 set peer 203.0.113.2
 set transform-set TS-AES
 match address VPN-TRAFFIC
!
interface GigabitEthernet0/1
 description Internet
 crypto map BRANCH-MAP
```

Headquarters has the same configuration with the peer set to `198.51.100.2` and the access list reversed (`10.1.0.0` to `10.2.0.0`). If the branch also uses NAT for internet access, make sure traffic to `10.1.0.0/16` is denied in the NAT access list, so it is not translated.

### Common mistakes
- Access lists that are not mirror images, so phase 2 fails to match.
- Forgetting to exempt VPN traffic from NAT.
- Applying the crypto map to the wrong interface.
- Overlapping address ranges at the two sites.
- Building a full mesh by hand for many sites instead of using a design that scales.

### Key terms
- **VPN gateway**: the router or firewall that ends a tunnel.
- **Interesting traffic**: traffic that matches the rule selecting what to protect.
- **Crypto map**: a Cisco IOS structure that ties the peer, settings and traffic selector together.
- **Route-based VPN**: a tunnel interface, with routes deciding what enters the tunnel.
- **Hub-and-spoke**: a design where each branch connects to a central site.

## Lesson 4: Remote access VPNs

A remote access VPN connects one person's device to the organization's network, so someone at home or travelling can reach internal resources.

### Key ideas
- **A client connects to a VPN gateway.** The gateway is usually a firewall or a dedicated appliance with a public address. The user starts a VPN client, authenticates, and receives an internal IP address.
- **IPsec remote access.** The client uses IKE (commonly IKEv2) and ESP. It needs software on the device, either a vendor client or one built into the operating system.
- **SSL/TLS VPN.** The same technology that protects HTTPS carries the tunnel, normally over TCP port 443, and some products also use UDP. It passes through most firewalls and hotel networks because port 443 is almost always open. Some products also offer a clientless mode through a web browser for a limited set of applications.
- **Authentication matters most.** A stolen password on a VPN gives an outsider a way into the network. Use multi-factor authentication, central accounts (such as RADIUS or SAML single sign-on) and, where possible, device certificates.
- **Full tunnel or split tunnel.** In a full tunnel, all of the user's traffic goes through the office. This allows inspection but uses more bandwidth. In a split tunnel, only traffic for company networks goes through the VPN and the rest goes straight to the internet. It is lighter but gives less visibility, so a decision is needed.
- **Limit what a VPN user can reach.** Give groups only the networks and ports they need. Treat VPN users as less trusted than devices in the office.
- **Check the device.** Many gateways check that the endpoint has updates, disk encryption or antivirus before allowing access.
- **Log and monitor.** Record who connected, when and from where, and alert on odd patterns such as logins from far apart locations within minutes.

### In practice
A user in a hotel connects to `vpn.example.com`. The gateway asks for their username, a password and a code from an authenticator app. After success, the laptop gets an address from a pool, such as `10.9.0.25`, plus a list of routes. With a split tunnel, the laptop sends traffic for `10.1.0.0/16` through the VPN and everything else out to the internet. The firewall rules for the `10.9.0.0/24` pool then allow the finance group to reach only the finance servers.

### Common mistakes
- Password-only logins on a gateway that faces the internet.
- Giving every VPN user the same wide access.
- Leaving old accounts and unpatched VPN appliances in service. VPN gateways are a common target because they face the internet, so apply vendor security updates promptly.
- Using a VPN address pool that overlaps with a network the user is on at home, such as `192.168.1.0/24`.
- Choosing full tunnel without checking that the gateway has the bandwidth.

### Key terms
- **Remote access VPN**: a VPN from one user's device to a network.
- **SSL/TLS VPN**: a VPN that uses TLS, normally on TCP 443.
- **Split tunnel**: only company traffic goes through the VPN.
- **Full tunnel**: all of the user's traffic goes through the VPN.
- **Multi-factor authentication (MFA)**: proving identity with more than one kind of evidence, such as a password and a code.

## Lesson 5: Troubleshoot VPN tunnels

Troubleshooting a tunnel means finding which stage has failed: reachability, phase 1, phase 2, or the traffic that is supposed to use the tunnel.

### Key ideas
- **Work in order.** First check that the two public addresses can reach each other and that the firewall in front allows UDP 500, UDP 4500 and ESP. Then check phase 1, phase 2, and finally routing and NAT.
- **Phase 1 fails.** Common causes are mismatched encryption, hash, DH group or authentication, a wrong pre-shared key, a wrong peer address, a blocked port, or one side behind NAT without NAT traversal.
- **Phase 1 is up but phase 2 fails.** Common causes are a transform set mismatch, access lists that are not mirrored, or a PFS setting that only one side uses.
- **Both phases are up but nothing works.** Check routing on both sides, a missing NAT exemption, firewall rules for the decrypted traffic, and whether the hosts reply to traffic from the other site.
- **Large packets fail but small ones work.** Tunnel headers make each packet bigger, so a packet that fit before may now exceed the path's MTU. Lower the TCP maximum segment size (MSS) on the tunnel and test again.
- **Logs tell you which side refused.** The device that rejects a proposal usually logs why. Read the logs on both ends, and use debug commands only when necessary, as they produce a lot of output.
- **Change one thing at a time.** Make a single change, then test again.
- **Test from the right place.** Test with a source address from the protected range, because a ping from the router's public interface does not match the tunnel rule.

### In practice
On Cisco IOS, start by looking at the two security associations:

```text
show crypto isakmp sa
show crypto ipsec sa
show crypto map
```

In `show crypto isakmp sa`, a state of `QM_IDLE` means phase 1 is established with IKEv1, and `MM_NO_STATE` suggests it is not progressing. In `show crypto ipsec sa`, compare the `#pkts encaps` and `#pkts decaps` counters. If `encaps` rises and `decaps` stays at zero, the local router sends but hears nothing back, so look at the far end. If neither rises, traffic is not matching the rule or not reaching the router.

Generate matching traffic from the branch LAN to a headquarters host, then test with a source address from the branch network:

```text
ping 10.1.5.20 source GigabitEthernet0/0
```

If more detail is needed, use `debug crypto isakmp` and `debug crypto ipsec` briefly, with logging limited, and turn them off with `undebug all` when you are done.

### Common mistakes
- Testing from the router's public interface instead of an address in the protected network.
- Changing several settings at once and losing track of what fixed it.
- Reading only one side's logs.
- Leaving debugging on during busy hours.
- Not checking the firewall and NAT in front of the VPN device.

### Key terms
- **Phase 1 (IKE SA)**: the protected negotiation channel between the peers.
- **Phase 2 (IPsec SA)**: the tunnel that carries the data.
- **MTU**: the largest packet a link can carry without fragmenting.
- **MSS**: the largest TCP data segment a host will send in one packet.
- **Dead peer detection**: a check that tells a device when the other end has stopped responding.

## Lesson 6: IKEv2 negotiation step by step

IKEv2 (RFC 7296) builds a working tunnel in four messages. Knowing what each message carries tells you which side failed and why, because every failure maps to a specific step.

### Key ideas
- **The first four messages come in two pairs.** `IKE_SA_INIT` is a request and a response. `IKE_AUTH` is a second request and response. After them, both peers have an IKE SA and the first child SA, which carries the data.
- **`IKE_SA_INIT` is sent in the clear.** The initiator proposes algorithms (encryption, integrity, pseudo-random function and Diffie-Hellman group), sends its Diffie-Hellman public value and a random number (nonce). The responder picks one proposal, answers with its own value and nonce, and both sides compute shared keys. Everything after this message is encrypted.
- **`IKE_AUTH` proves identity and sets up the child SA.** Each side sends its identity and an authentication payload, which is a signature or a value built from the pre-shared key. It also carries the child SA proposal and the **traffic selectors**, which say which source and destination addresses the tunnel will protect.
- **Traffic selectors must overlap.** If the branch offers `10.2.0.0/16` to `10.1.0.0/16` and headquarters only allows `10.1.0.0/24`, the negotiation narrows or fails. Many vendors expect an exact match, so write both sides the same.
- **Behind NAT, the ports change.** Both sides send NAT detection payloads in `IKE_SA_INIT`. If a NAT device is found, later messages move from UDP port 500 to UDP port 4500.
- **Later exchanges maintain the tunnel.** `CREATE_CHILD_SA` rekeys an SA or adds another child SA. `INFORMATIONAL` carries liveness checks and deletes SAs. IKEv2 has no separate "phase" names, but many engineers still call the IKE SA phase 1 and the child SA phase 2.
- **A failed step returns a notification.** The error names the reason, such as `NO_PROPOSAL_CHOSEN`, `INVALID_KE_PAYLOAD`, `AUTHENTICATION_FAILED` or `TS_UNACCEPTABLE`.

### In practice
A branch router at `198.51.100.2` cannot bring up a tunnel to headquarters at `203.0.113.2`. List the IKE SAs and the negotiated settings:

```text
show crypto ikev2 sa
show crypto ikev2 sa detail
show crypto ikev2 proposal
```

If no SA appears, the problem is in `IKE_SA_INIT`: check that UDP 500 reaches the peer and that both sides share at least one encryption, integrity and group combination. If an SA appears and then drops, read the error from `IKE_AUTH`. For a short, targeted look at the exchange:

```text
debug crypto ikev2 error
debug crypto ikev2 internal
```

Match what you see to the step:

| What you see | Failed step | Look at |
|---|---|---|
| No response at all | Before `IKE_SA_INIT` | Routing, firewall, ACL on UDP 500 and 4500 |
| `NO_PROPOSAL_CHOSEN` | `IKE_SA_INIT` or the child SA in `IKE_AUTH` | Algorithms and groups on both sides |
| `INVALID_KE_PAYLOAD` | `IKE_SA_INIT` | The Diffie-Hellman group, so both sides use the same one |
| `AUTHENTICATION_FAILED` | `IKE_AUTH` | Pre-shared key, certificate and identity values |
| `TS_UNACCEPTABLE` | `IKE_AUTH` | Traffic selectors, which should mirror each other |

Turn debugging off with `undebug all` as soon as you have what you need.

### Common mistakes
- Treating "IKE is up" as "the tunnel works". The child SA and traffic selectors are separate checks.
- Writing traffic selectors that do not mirror each other at both ends.
- Opening UDP 500 on a firewall but not UDP 4500.
- Fixing authentication when the real failure is a proposal mismatch in `IKE_SA_INIT`.
- Reading only the initiator's log. The responder often logs the clearest reason.

### Key terms
- **`IKE_SA_INIT`**: the first exchange, which agrees on algorithms and creates shared keys.
- **`IKE_AUTH`**: the second exchange, which proves identity and creates the first child SA.
- **Nonce**: a random value each side sends so keys are fresh.
- **Traffic selector**: the source and destination addresses a child SA protects.
- **`CREATE_CHILD_SA`**: the exchange that rekeys an SA or adds a child SA.
