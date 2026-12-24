# Module 43: VPNs

A virtual private network (VPN) carries private traffic across a network you do not control, usually the internet, inside an encrypted and authenticated tunnel. Companies use VPNs to join branch offices to headquarters and to let staff work safely from anywhere. This module covers why VPNs exist, the main ideas of IPsec, site-to-site tunnels, remote access VPNs including SSL/TLS VPNs, and how to troubleshoot a tunnel that will not come up or will not pass traffic. Examples use Cisco IOS syntax and invented networks. Public addresses come from the documentation ranges (`198.51.100.0/24` and `203.0.113.0/24`), which are never used on the real internet. Other vendors use different syntax for the same ideas, so check your product's documentation before you type a command on a real device.

## Lesson 1: Why VPNs exist

Imagine a company with a headquarters and a small branch office in another city. Staff at the branch need to open files on a server at headquarters, and the two offices use private addresses that the internet cannot route. The company can pay a telecom provider for a dedicated line, or it can use the internet connection both offices already have. The internet is cheap and everywhere, but it is also owned by thousands of other organisations. This lesson explains how a VPN lets the two offices behave as if they were on the same private network even though their traffic crosses the public internet. By the end you should be able to describe what a VPN protects, how the tunnel works, and where its limits are.

### The problem: the internet is not private

A packet sent across the internet passes through many routers run by companies you have never dealt with. Any of them could, in principle, copy it, read it or change it, and the sender would never know. For web shopping this is solved by encrypting each connection separately with HTTPS. For a branch office that needs to reach file servers, printers, databases and many other private services, protecting each application separately would be unmanageable. A VPN solves the problem once, for all of it, below the applications.

The word "private" in VPN means the traffic is protected, not that it travels on separate cables. The packets still use the shared internet, but they are wrapped so that outsiders cannot make sense of them.

### What a VPN protects

A well-built VPN provides three things. **Confidentiality** means other people cannot read the data, because it is encrypted. **Integrity** means any change made on the way is detected, because each packet carries a check value that the receiving end verifies. **Authentication** means each end proves who it is before the tunnel is built, so a stranger cannot simply pretend to be the headquarters router. Without authentication, an attacker could set up a tunnel to themselves and receive your traffic privately.

### How a tunnel works

A tunnel works by **encapsulation**: placing one packet inside another. Take a branch PC at `10.2.1.10` sending to the file server at `10.1.5.20`. The branch router receives that packet, encrypts the whole thing, and puts it inside a new packet whose source is the branch router's public address and whose destination is the headquarters router's public address. The internet only ever sees the outer addresses and unreadable data. At headquarters, the router removes the outer packet, decrypts the original and delivers it to `10.1.5.20`.

This is why the private addresses inside, such as `10.1.0.0/16`, never need to be routable on the internet. Routers on the way route only the outer packet, between the two public addresses.

### Two common shapes

A **site-to-site VPN** joins two networks. The tunnel runs between two devices, usually the routers or firewalls at each site, and everyone behind them uses it without doing anything. A **remote access VPN** connects one user's computer, perhaps at home or in a hotel, to the company network. The first is permanent infrastructure, the second is started by a person when needed. Later lessons cover both. Most companies run both at once: the branch routers hold permanent site-to-site tunnels, and travelling staff dial in to the same headquarters gateway when they need to.

### Why not just buy a private line?

A leased line or an MPLS service from a provider gives a dedicated path with a promised level of service. It is predictable but expensive. A VPN over ordinary internet access costs far less, but the path quality is not guaranteed: a slow or congested internet provider makes the VPN slow too. Many companies use both, or use a VPN as a backup for a leased line. The decision usually comes down to what an outage costs. A shop that only needs its till reports to reach head office can accept a slower, best-effort path, while a trading floor may pay for the guaranteed one.

### What a VPN does not do

A VPN protects traffic in transit between its two ends and nothing else. It does not make either end safe. A laptop that has caught malware can connect over a VPN and bring the malware straight into the office, so the usual access rules and filtering still apply behind the tunnel. Not every tunnel is encrypted, either. **GRE** builds a tunnel with no protection at all, and is often combined with IPsec when privacy is needed. Finally, a VPN hides the content but not the fact that two sites are talking: the outer addresses, packet sizes and timing are still visible.

### In practice

A branch office with the private network `10.2.0.0/16` and a router at `198.51.100.2` needs to reach headquarters, `10.1.0.0/16`, whose router is at `203.0.113.2`. Staff at the branch open files on a headquarters server at `10.1.5.20`. The branch router encrypts the packet, wraps it in a new packet from `198.51.100.2` to `203.0.113.2`, and sends it over the internet. The headquarters router unwraps and decrypts it, then delivers it to `10.1.5.20`. Anyone who captures the packet on the way sees only the two outer addresses and encrypted data.

You can see the same split in a capture. A capture taken inside the branch shows `10.2.1.10` to `10.1.5.20`. A capture taken on the internet link shows only `198.51.100.2` to `203.0.113.2`, with no readable content.

### Common mistakes

- Believing a VPN hides everything. The outer addresses, packet sizes and timing are still visible.
- Using overlapping private ranges at both ends. If both sites use `10.1.0.0/16`, a router cannot tell which side an address belongs to.
- Treating GRE as secure because it is called a tunnel.
- Giving VPN users full access to the network instead of only what they need.

### Key ideas

- A VPN protects traffic across a network you do not control, using encryption, integrity checks and authentication.
- The tunnel wraps each original packet inside a new one between the two VPN endpoints, so private addresses stay hidden.
- Site-to-site VPNs join networks; remote access VPNs connect one user.
- A VPN is cheaper than a private line but has no guaranteed quality, and it protects only the traffic in transit.

### Key terms

- **VPN**: a private, protected connection over a shared or public network.
- **Tunnel**: traffic wrapped inside other packets between two endpoints.
- **Site-to-site VPN**: a tunnel that joins two networks.
- **Remote access VPN**: a connection from one user's device to a network.
- **Encapsulation**: placing one packet inside another.
- **GRE**: a tunnelling method that does not encrypt.

## Lesson 2: IPsec concepts

Lesson 1 said a VPN encrypts, checks and authenticates. IPsec is the most widely used set of standards that does this for IP traffic, and it is the usual basis for site-to-site VPNs. It looks like a pile of acronyms at first, but it answers a short list of questions: how do two devices who have never met prove who they are, how do they agree on secret keys across a network anyone can watch, and how do they then protect each packet? The example continues from Lesson 1: the branch router at `198.51.100.2` and the headquarters router at `203.0.113.2`.

### Where IPsec works

IPsec works at the network layer. It protects IP packets themselves, so it secures anything that travels over IP, whether that is file sharing, email or a database, without changing any of those applications. This is the main reason it suits whole-network VPNs. Compare this with protecting each application on its own, such as turning on encryption in the file server, the mail system and the database separately. That means many settings in many places, and every forgotten one is a gap. With IPsec the two gateways protect everything between the sites with one configuration, and a new application gets the protection the day it starts using the tunnel.

### ESP: the protocol that carries your data

IPsec has two data-protection protocols. **ESP** (Encapsulating Security Payload, IP protocol number 50) provides encryption, integrity and authentication, and it is the one almost everyone uses. **AH** (Authentication Header, protocol 51) provides integrity without encryption, so it is rarely used. Notice that these are IP protocol numbers, not TCP or UDP ports. That matters when you open a firewall, because a rule that allows only ports will not let ESP through. If you test a new VPN and nothing arrives, this is one of the first places to look, along with whether UDP 500 and UDP 4500 are open for IKE.

### IKE: agreeing on keys

Encrypting needs a secret key shared by both ends, but the two routers cannot send it across the internet in plain text. **IKE** (Internet Key Exchange) is the protocol that solves this. It runs over UDP port 500 (and UDP port 4500 when a NAT device is in the way, covered below), lets the two devices authenticate each other, and uses a mathematical method called **Diffie-Hellman** to create a shared key without ever sending it. IKEv2 (RFC 7296) is the current version; IKEv1 is older and still common in existing networks.

The two devices must agree on several parameters before they can talk: the encryption algorithm (such as AES), the integrity algorithm (such as SHA-256), the Diffie-Hellman **group** (which sets the size of the numbers used in the exchange) and how each side proves its identity. If either side offers nothing the other accepts, the negotiation fails.

### Two stages and security associations

IPsec builds the tunnel in two stages. First, the peers build an **IKE security association (SA)**: a protected channel used only for negotiation. Cisco IOS with IKEv1 calls this phase 1. Then, through that channel, they negotiate the **IPsec SAs** that carry the actual data. This is phase 2, called a child SA in IKEv2. A security association is the set of keys and settings agreed for traffic in one direction, so a working tunnel has a pair of IPsec SAs, one for each direction.

Think of phase 1 as two people meeting in a private room to agree on a code, and phase 2 as them then using that code to send packages.

### Proving identity, and modes

Each side authenticates with either a **pre-shared key** or a **certificate**. A pre-shared key is a secret string configured on both devices. It is simple, but it must be long and random, and it should be different for each site, because anyone who learns it can impersonate either end. Certificates are issued by a trusted authority, scale better to many sites and avoid sharing a secret.

IPsec has two **modes**. In tunnel mode, the whole original packet, including its header, is wrapped in a new IP header, which is what site-to-site VPNs use. In transport mode, only the payload is protected and the original header stays, which suits protecting traffic directly between two hosts.

### NAT, rekeying and forward secrecy

If a NAT device sits between the peers, plain ESP has no port numbers for it to translate, so the traffic breaks. **NAT traversal** solves this by wrapping IKE and ESP in UDP port 4500. Keys are also replaced regularly. A **lifetime** limits how long (and, on some platforms, how much traffic) one key protects, so a stolen key exposes little. **Perfect forward secrecy (PFS)** creates fresh key material for each rekey, so a stolen key cannot be used on older recorded traffic.

{{visual:ipsec-ike-esp}}

Follow the diagram from left to right: the two peers negotiate with IKE first, then the data flows in ESP packets protected by the keys that negotiation produced.

### In practice

The pieces are visible on Cisco IOS. This shows the phase 1 settings (an IKEv1 ISAKMP policy), the pre-shared key and the phase 2 transform set. `encryption`, `hash` and `group` are the agreed algorithms, `authentication pre-share` selects the key method, and `lifetime` is in seconds:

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

### Key ideas

- IPsec protects IP packets, so applications need no changes.
- ESP protects the data; IKE authenticates the peers and agrees on keys.
- A tunnel is built in two stages: an IKE SA for negotiation, then IPsec SAs for data, one for each direction.
- Both sides must match on algorithms, DH group and authentication method.
- NAT needs NAT traversal on UDP 4500, and keys are replaced on a lifetime, ideally with PFS.

### Key terms

- **IPsec**: a suite of protocols that protects IP traffic.
- **ESP**: the IPsec protocol that encrypts and authenticates packets.
- **IKE**: the protocol that authenticates the peers and negotiates keys.
- **Security association (SA)**: the agreed keys and settings for one direction of protected traffic.
- **Diffie-Hellman**: a method that lets two devices create a shared secret across an open network.
- **Perfect forward secrecy**: creating new key material so past traffic stays safe if a key is later stolen.

## Lesson 3: Site-to-site VPNs

Lessons 1 and 2 explained why a tunnel exists and how IPsec builds it. A site-to-site VPN is that tunnel put to work permanently between two or more networks. Users never start it themselves: the branch PC simply opens a file on `10.1.5.20`, and the routers do the rest. This lesson shows how a site-to-site VPN decides what to protect, the two ways to configure it, and the planning that avoids the usual failures. The example is the branch router at `198.51.100.2` (network `10.2.0.0/16`) and the headquarters router at `203.0.113.2` (network `10.1.0.0/16`).

### The gateways do the work

Each site has a **VPN gateway**, a router or firewall that encrypts traffic leaving for the other site and decrypts what arrives. The computers need no VPN software and may not know the tunnel exists. This is the main advantage of a site-to-site VPN: you configure two devices, not hundreds of PCs. The cost is that the gateways become critical. Every packet to the other site passes through them, so their processing power and their internet link set the limit on speed. A small router that encrypts at 100 Mbit/s cannot serve a 1 Gbit/s office however fast the internet link is, so check the vendor's stated encryption throughput before you buy.

### Deciding what goes into the tunnel

The gateway needs a rule that says which traffic to protect. There are two styles. In a **policy-based** VPN, an access list selects the traffic, called **interesting traffic**. A packet from `10.2.0.0/16` to `10.1.0.0/16` matches, so it is encrypted and sent through the tunnel, and the first match causes the tunnel to be built if it is not up yet. Both sites must write mirrored lists: the source of one is the destination of the other. If they differ, the two sides disagree about what the tunnel carries, and phase 2 fails.

In a **route-based** VPN, the tunnel is a virtual interface, and the routing table decides what goes into it: a route to `10.1.0.0/16` pointing at the tunnel interface sends that traffic through. Route-based tunnels work with dynamic routing protocols and are easier to grow, so they are the better choice for larger networks. Policy-based configuration is common on older equipment and for simple links.

### NAT and routing

Two problems catch most beginners. First, the traffic must be routed toward the gateway, which is normally already true for the default route. Second, if the branch router also does NAT to give the office internet access, it will translate `10.2.0.0/16` to its public address before the VPN sees the packet. The packet then no longer matches the VPN rule, so it leaves unencrypted and fails. The fix is a **NAT exemption**: deny traffic between the two sites in the NAT access list so it is not translated.

Putting this together for the example: when a branch PC sends a packet to `10.1.5.20`, the router sees that the destination matches the VPN rule. If the tunnel is not up, it starts the IKE negotiation with `203.0.113.2` and holds the first packets for a moment. When both phases finish, it encrypts the packet with ESP and sends it out of the internet interface. The PC may notice only that the very first request was a little slow, which is the tunnel being built.

### Planning before configuring

Plan the addressing first. Each site needs its own non-overlapping range: if both sites use `10.1.0.0/16`, a router cannot tell which side an address belongs to, and renumbering later is painful. Each gateway needs a stable public address, or a name that resolves to it. Decide the shape of the network too. In **hub-and-spoke**, each branch connects only to headquarters, and branch-to-branch traffic passes through the hub. A full mesh gives every pair of sites a direct tunnel, which is faster between branches but needs many more tunnels (for 10 sites, 45 instead of 9) and many more settings to maintain.

### Planning for failure

An office that depends on a tunnel is offline when the tunnel fails. A second tunnel over another internet link provides a backup path, and **dead peer detection** lets a gateway notice that the far end has stopped answering so it can rebuild the tunnel or switch routes instead of sending traffic into silence. Without it, the gateway might keep sending packets into a tunnel whose other end rebooted an hour ago, and users would see only a hung connection. With it, the gateway notices the silence within a short time, tears down the stale state and builds a fresh tunnel, which often fixes the problem without anyone being called.

### In practice

A policy-based IPsec VPN on the branch router. The access list names the traffic to protect, and the crypto map joins it to the peer and the transform set from the previous lesson. `crypto map BRANCH-MAP 10 ipsec-isakmp` creates entry 10 of the map, `set peer` names the far gateway and `match address` points at the access list:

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

The map is applied to the interface facing the internet. Headquarters has the same configuration with the peer set to `198.51.100.2` and the access list reversed (`10.1.0.0` to `10.2.0.0`). If the branch also uses NAT for internet access, make sure traffic to `10.1.0.0/16` is denied in the NAT access list, so it is not translated.

### Common mistakes

- Access lists that are not mirror images, so phase 2 fails to match.
- Forgetting to exempt VPN traffic from NAT.
- Applying the crypto map to the wrong interface.
- Overlapping address ranges at the two sites.
- Building a full mesh by hand for many sites instead of using a design that scales.

### Key ideas

- Two VPN gateways encrypt and decrypt for everyone behind them.
- Policy-based VPNs use an access list for interesting traffic; route-based VPNs use a tunnel interface and routing.
- The two ends' lists must mirror each other, and VPN traffic must be exempt from NAT.
- Plan non-overlapping addressing, hub-and-spoke or mesh, and a backup path.

### Key terms

- **VPN gateway**: the router or firewall that ends a tunnel.
- **Interesting traffic**: traffic that matches the rule selecting what to protect.
- **Crypto map**: a Cisco IOS structure that ties the peer, settings and traffic selector together.
- **Route-based VPN**: a tunnel interface, with routes deciding what enters the tunnel.
- **Hub-and-spoke**: a design where each branch connects to a central site.
- **NAT exemption**: a rule that stops VPN traffic being translated.

## Lesson 4: Remote access VPNs

A site-to-site VPN suits offices. A person working from home or a hotel is different: a single laptop, on a network the company does not control, needs to reach internal resources such as file servers or an intranet. A **remote access VPN** does this. The user starts a client, signs in, and for as long as it is connected the laptop behaves as if it were on the company network. This lesson explains how the connection is made, the two main technologies, and the decisions that decide whether it is safe.

### The basic connection

A remote access VPN has a **VPN gateway**, usually a firewall or dedicated appliance with a public address, listening for connections. The user starts a VPN client and enters a username and further proof of identity. If these are accepted, the gateway gives the laptop an internal IP address from a pool, say `10.9.0.25`, along with a list of routes that say which destinations to send through the VPN. From then on the laptop can reach `10.1.5.20` as if it were in the office, and everything is encrypted between the laptop and the gateway.

### IPsec and SSL/TLS VPNs

There are two main technologies. An **IPsec remote access VPN** uses IKE (commonly IKEv2) and ESP, as in the earlier lessons. It needs software on the laptop, either a vendor client or one built into the operating system. An **SSL/TLS VPN** uses TLS, the same technology that protects HTTPS, normally over TCP port 443, and some products also use UDP. Its practical strength is that port 443 is open almost everywhere, so it works through hotel and airport networks that block other traffic. Some products also offer a clientless mode through a web browser for a limited set of applications. Which to choose depends on the equipment, the devices people use and the networks they travel on.

One practical detail is the address pool. The gateway gives each client an address from a range that must not overlap with any network the client or the office uses. If the pool is `192.168.1.0/24` and the user's home router also uses `192.168.1.0/24`, the laptop cannot tell whether `192.168.1.10` is the printer at home or a server in the office, and traffic goes to the wrong place. Choose a pool that is unlikely to clash, such as an unusual part of the `10.0.0.0/8` space.

### Authentication is the real security

A VPN gateway faces the internet, so anyone can try to log in to it. A stolen password on a VPN gives an outsider a direct path into the office network. Use multi-factor authentication (MFA), meaning proof of identity with more than one kind of evidence, such as a password plus a code from an authenticator app. Use central accounts so that disabling a leaver in one place removes VPN access, for example through RADIUS or SAML single sign-on. Where possible, add device certificates so that only company-managed laptops can connect.

### Full tunnel or split tunnel

You must decide what happens to the user's other traffic. In a **full tunnel**, everything the laptop sends goes through the VPN and out of the office's internet connection. This lets the company inspect and filter all of it, but it uses more office bandwidth and slows web browsing. In a **split tunnel**, only traffic for company networks goes through the VPN and the rest goes straight to the internet. That is lighter, but the company has less visibility into what the laptop is doing. Neither is always right, so it is a decision for the organisation's policy. A laptop on a split tunnel is also on the user's home network at the same time, so it exposes the office network to whatever else is there. Some organisations accept that for home workers on managed laptops and require a full tunnel on untrusted networks, such as public Wi-Fi.

Authentication also has to continue after the first login. Sessions should expire, and a user who leaves the company should lose access immediately, which central accounts make possible. A single shared VPN login used by a whole team defeats the purpose, because you can never tell who did what and you cannot remove one person without changing it for everyone.

### Limiting what VPN users can reach

Treat VPN users as less trusted than devices in the office. Give each group only the networks and ports it needs, using firewall rules on the VPN address pool, so that a compromised laptop cannot reach everything. Many gateways can also check the device before letting it in, for example that it has updates installed, disk encryption on and antivirus running. Finally, keep logs of who connected, when and from where, and alert on odd patterns such as logins from places far apart within minutes.

### In practice

A user in a hotel connects to `vpn.example.com`. The gateway asks for their username, a password and a code from an authenticator app. After success, the laptop gets an address from a pool, such as `10.9.0.25`, plus a list of routes. With a split tunnel, the laptop sends traffic for `10.1.0.0/16` through the VPN and everything else out to the internet. The firewall rules for the `10.9.0.0/24` pool then allow the finance group to reach only the finance servers.

To see what the client received on a Windows laptop, list its routes and look for the VPN address:

```powershell
route print
ipconfig
```

`ipconfig` shows the VPN adapter and its `10.9.0.x` address, and `route print` shows which networks are sent through it, which is how you confirm whether the tunnel is split or full.

### Common mistakes

- Password-only logins on a gateway that faces the internet.
- Giving every VPN user the same wide access.
- Leaving old accounts and unpatched VPN appliances in service. VPN gateways are a common target because they face the internet, so apply vendor security updates promptly.
- Using a VPN address pool that overlaps with a network the user is on at home, such as `192.168.1.0/24`.
- Choosing full tunnel without checking that the gateway has the bandwidth.

### Key ideas

- A remote access VPN connects one device to a gateway, which assigns it an internal address and routes.
- IPsec needs a client and uses IKE and ESP; SSL/TLS VPNs use TCP 443 and pass through most networks.
- Strong authentication, with MFA and central accounts, matters most because the gateway faces the internet.
- Full tunnel sends all traffic through the office; split tunnel sends only company traffic.
- Limit what VPN users can reach, keep the gateway patched, and log connections.

### Key terms

- **Remote access VPN**: a VPN from one user's device to a network.
- **SSL/TLS VPN**: a VPN that uses TLS, normally on TCP 443.
- **Split tunnel**: only company traffic goes through the VPN.
- **Full tunnel**: all of the user's traffic goes through the VPN.
- **Multi-factor authentication (MFA)**: proving identity with more than one kind of evidence, such as a password and a code.
- **Address pool**: the range of internal addresses a gateway hands to VPN clients.

## Lesson 5: Troubleshoot VPN tunnels

A tunnel that does not work can fail in several places, and guessing wastes hours. Troubleshooting a tunnel means finding which stage failed, working from the outside in: can the two gateways reach each other, did the negotiation succeed, and is the intended traffic actually using the tunnel? This lesson gives that order of work and the commands that answer each question, using the branch (`198.51.100.2`) and headquarters (`203.0.113.2`) example.

### Work in order

Start with reachability. The two public addresses must reach each other, and any firewall in front of the VPN device must allow UDP 500 and UDP 4500 for IKE, and ESP (protocol 50) for the data. If the two gateways cannot talk at all, no setting inside the VPN matters. A simple test is a ping between the two public addresses, remembering that some providers block ping, so a failed ping is a hint and not proof. Only when that works do you check phase 1, then phase 2, and finally routing and NAT for the traffic itself.

### When phase 1 fails

Phase 1 is the negotiation channel, so failures here are about the two sides disagreeing or not hearing each other. The usual causes are mismatched encryption, hash, Diffie-Hellman group or authentication method, a wrong pre-shared key, a wrong peer address, a blocked port, or one side behind NAT without NAT traversal. The logs on the device that refused usually say which. Compare the two configurations line by line, because one different number in `group` is enough. A useful habit is to print the phase 1 policy from both routers and read them side by side. Look at encryption, hash, group, authentication and lifetime. The lifetime does not have to match exactly, since the shorter one wins, but the others must. If you changed a setting on one side and not the other, that is your fault line.

### When phase 1 is up but phase 2 fails

If the negotiation channel is up but no data tunnel forms, look at what phase 2 compares: the transform set (encryption and integrity for the data), the traffic selectors or access lists, and PFS. A transform set mismatch, access lists that are not mirror images, or a PFS setting enabled on only one side are the common causes. The state of phase 1 is useful evidence here: it proves the keys, the addresses and the pre-shared key are correct, so you can ignore those and concentrate on the data settings and the traffic rule.

### When both phases are up but nothing works

Now the tunnel exists, but traffic does not pass. Check routing on both sides, since the destination must be reachable through the gateway. Check for a missing NAT exemption, which makes traffic skip the tunnel. Check the firewall rules that apply to traffic after decryption, and whether the destination host replies at all, for example a server with its own firewall that only accepts connections from its local subnet. since a host with its own firewall may ignore pings from another network.

This is also where asymmetry shows. If `encaps` on the branch rises, but `decaps` on headquarters stays at zero, the packets are being lost between the two sites, perhaps by a firewall that drops ESP. If `decaps` rises on headquarters but the branch never receives replies, the return path is faulty, often a missing route or a NAT rule on headquarters that translates the replies. Looking at both ends tells you which direction is broken.

### Large packets fail, small ones work

A particularly confusing fault is that pings work but file transfers hang. Tunnel headers make every packet larger, so a packet that fitted the path before may now exceed its **MTU** (maximum transmission unit, the largest packet a link carries without splitting it). The fix is to lower the TCP **maximum segment size (MSS)** on the tunnel, so hosts send smaller segments, and test again. A typical value is 1350 to 1400 bytes on the tunnel interface, but the right number depends on the overhead of your IPsec settings, so check what your vendor recommends. The symptom is classic: a ping works because it is small, a web page starts to load then stalls, and a large file never finishes.

### Method

Read the logs on both ends, because the device that rejects a proposal usually logs the reason. Use debug commands only when needed, briefly, since they print a lot. Change one thing at a time, then test again, otherwise you will not know which change fixed it. And test from the right place: a ping from the router's public interface does not match the tunnel rule, so it proves nothing about the tunnel. On Cisco IOS the extended ping lets you pick a source address, and on a firewall you can usually run a packet-trace tool that shows which rule a test packet matches. Use whichever your platform offers, and always send the test from inside the protected range.

Keep a short record while you work: what you tested, what you saw, and what you changed. When a tunnel is fixed, write down the cause. The same tunnel will fail again, perhaps when someone else changes a firewall rule or a provider changes an address, and the record turns a long investigation into a short one. It also lets a colleague on the next shift continue without starting over.

### In practice

On Cisco IOS, start by looking at the two security associations. `show crypto isakmp sa` lists phase 1, `show crypto ipsec sa` lists phase 2 with packet counters, and `show crypto map` shows the applied configuration:

```text
show crypto isakmp sa
show crypto ipsec sa
show crypto map
```

In `show crypto isakmp sa`, a state of `QM_IDLE` means phase 1 is established with IKEv1, and `MM_NO_STATE` suggests it is not progressing. In `show crypto ipsec sa`, compare the `#pkts encaps` and `#pkts decaps` counters. If `encaps` rises and `decaps` stays at zero, the local router sends but hears nothing back, so look at the far end. If neither rises, traffic is not matching the rule or not reaching the router.

Generate matching traffic from the branch LAN to a headquarters host. The `source` option makes the ping come from the branch network address instead of the router's public interface:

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

### Key ideas

- Check in order: reachability and ports, phase 1, phase 2, then routing and NAT.
- Phase 1 faults are mismatched settings, wrong keys or blocked ports; phase 2 faults are transform sets, mirrored lists or PFS.
- `encaps` rising with `decaps` at zero means the far end is not answering.
- Large packets failing points to MTU and MSS.
- Read both ends' logs, change one thing at a time, and test from a protected address.

### Key terms

- **Phase 1 (IKE SA)**: the protected negotiation channel between the peers.
- **Phase 2 (IPsec SA)**: the tunnel that carries the data.
- **MTU**: the largest packet a link can carry without fragmenting.
- **MSS**: the largest TCP data segment a host will send in one packet.
- **Dead peer detection**: a check that tells a device when the other end has stopped responding.

## Lesson 6: IKEv2 negotiation step by step

Lesson 2 described IKE in outline. IKEv2 (RFC 7296) builds a working tunnel with four messages, and knowing what each carries tells you which side failed and why, because every failure maps to a specific step. This lesson walks through the exchange between the branch router (the initiator, `198.51.100.2`) and headquarters (the responder, `203.0.113.2`), then shows how to read a failure.

### The four messages

The first four messages come in two pairs. `IKE_SA_INIT` is a request and a response. `IKE_AUTH` is a second request and response. After them, both peers have an IKE SA and the first child SA, which carries the data. Later messages maintain the tunnel but are not needed to bring it up. It is useful to think of the second pair as being protected by the keys created in the first. That is why a failure in the first pair is about agreeing on cryptography, while a failure in the second is about who you are and what you will carry.

### Step one: IKE_SA_INIT

The first pair agrees on how to protect everything that follows, and it is sent in the clear because no keys exist yet. The initiator sends the algorithms it supports (encryption, integrity, a pseudo-random function and a Diffie-Hellman group), its Diffie-Hellman public value and a random number called a **nonce**. The responder picks one proposal it also supports, answers with its own public value and its own nonce, and both sides now compute shared keys. Everything after this pair is encrypted.

If no proposal matches, the responder replies with `NO_PROPOSAL_CHOSEN`. If the initiator guessed a Diffie-Hellman group the responder does not accept, the responder replies `INVALID_KE_PAYLOAD` and names the group it wants, so the initiator can try again. The first mismatch is common when the two vendors have different default groups, so the exchange takes an extra round to settle. That retry is normal, but if it repeats, set both sides to the same group in the configuration instead of relying on it.

The nonces matter because they are mixed into the keys. Each side contributes one, so neither side can force the same keys to be reused, and a recording of an earlier negotiation cannot be replayed to build a tunnel later. The Diffie-Hellman values are the other ingredient. Each side keeps a private number, sends a public value computed from it, and combines the other side's public value with its own private number. Both arrive at the same secret, and an observer who sees only the public values cannot compute it. From that secret the devices derive the keys for the IKE SA.

### Step two: IKE_AUTH

Now encrypted, the second pair proves identity and sets up the first data tunnel. Each side sends its identity and an authentication payload, a signature or a value built from the pre-shared key. It also carries the proposal for the child SA and the **traffic selectors**, which state which source and destination addresses the tunnel will protect. If the proof fails, the notification is `AUTHENTICATION_FAILED`. If the selectors do not fit, it is `TS_UNACCEPTABLE`.

Traffic selectors are the IKEv2 counterpart of the mirrored access lists in Lesson 3. If the branch offers `10.2.0.0/16` to `10.1.0.0/16` and headquarters only allows `10.1.0.0/24`, the negotiation narrows or fails. Many vendors expect an exact match, so write both sides the same.

### NAT and later exchanges

Both sides send NAT detection payloads in `IKE_SA_INIT`. If a NAT device is found, later messages move from UDP port 500 to UDP port 4500. After the tunnel is up, `CREATE_CHILD_SA` rekeys an SA or adds another child SA, and `INFORMATIONAL` carries liveness checks and deletions. IKEv2 has no separate "phase" names, but many engineers still call the IKE SA phase 1 and the child SA phase 2, which is why the earlier lessons use those words.

The responder is usually the better place to read first. When a proposal is rejected, it knows what the initiator offered and what it would have accepted, so its log often reads like "received proposal AES-CBC-128 / SHA1 / group 2, expected AES-CBC-256 / SHA-256 / group 14". The initiator often only sees that no answer came back or that a notification arrived, without the detail of why. Reading both logs together turns a guess into a comparison.

### Reading a failure

Every failure returns a notification that names the reason, and the step it appears in tells you where to look. Silence before `IKE_SA_INIT` usually means a network or firewall problem. Notifications during `IKE_SA_INIT` are about algorithms and groups. Notifications during `IKE_AUTH` are about identity or traffic selectors. This is much faster than comparing both configurations in full. Take two examples. If a tunnel works for months and then drops after a certificate was renewed on one side, the failure is in `IKE_AUTH` with `AUTHENTICATION_FAILED`, so you check certificate trust and identity, and leave the algorithms alone. If a new branch is added and its tunnel never appears at all, with no notification, you check routing and the firewall for UDP 500, because the first message is not even arriving.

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
| --- | --- | --- |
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

### Key ideas

- IKEv2 brings up a tunnel with `IKE_SA_INIT` then `IKE_AUTH`, two request-and-response pairs.
- `IKE_SA_INIT` agrees algorithms and keys in the clear; everything after it is encrypted.
- `IKE_AUTH` proves identity and creates the first child SA with its traffic selectors.
- The notification name and the step it occurs in point to the cause.

### Key terms

- **`IKE_SA_INIT`**: the first exchange, which agrees on algorithms and creates shared keys.
- **`IKE_AUTH`**: the second exchange, which proves identity and creates the first child SA.
- **Nonce**: a random value each side sends so keys are fresh.
- **Traffic selector**: the source and destination addresses a child SA protects.
- **`CREATE_CHILD_SA`**: the exchange that rekeys an SA or adds a child SA.
